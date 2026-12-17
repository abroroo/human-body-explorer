#!/usr/bin/env python3
"""
Asset pipeline: BodyParts3D STL meshes  ->  public/models/anatomy.glb + src/data/centerlines.json

Source data
-----------
BodyParts3D, (c) The Database Center for Life Science, licensed under
CC Attribution-Share Alike 2.1 Japan.  Version 3.0 (20110915) STL files, as mirrored at
https://github.com/Kevin-Mattheus-Moerman/BodyParts3D  (assets/BodyParts3D_data/stl)

Usage
-----
    python -m venv .venv && .venv/bin/pip install numpy scipy trimesh fast-simplification scikit-image networkx
    .venv/bin/python tools/build_assets.py /path/to/BodyParts3D_data/stl
    npm run assets:compress        # meshopt -> public/models/anatomy.glb

What it does
------------
1. Builds a clean, smooth torso + head "hull" from the full-body skin mesh (arms and legs cut off).
2. Decimates + gently smooths each organ mesh and groups FMA parts into app-level organs.
3. Converts BodyParts3D millimetre coordinates (X = body's left, Y = posterior, Z = superior)
   into scene units (1 unit = 10 cm, Y up, +Z = anterior).
4. Replaces the jejunum/ileum blob cluster with a smooth coiled tube grown inside the same volume.
5. Extracts flow centerlines (voxel skeletons) through the gut tubes and the main vessels.
"""
import json
import os
import sys

import fast_simplification as fs
import networkx as nx
import numpy as np
import scipy.sparse as sp
import trimesh
from scipy import ndimage as ndi
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from skimage import measure
from skimage.morphology import skeletonize

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data-src", "stl")
OUT_GLB = os.path.join(ROOT, "tools", "out", "anatomy.raw.glb")
OUT_JSON = os.path.join(ROOT, "src", "data", "centerlines.json")

SCALE = 0.01          # mm -> scene units (10 cm)
ORIGIN = np.array([0.0, -110.0, 1150.0])  # BodyParts3D point that becomes scene origin


def to_scene(p):
    p = np.asarray(p, dtype=np.float64) - ORIGIN
    return np.stack([p[..., 0], p[..., 2], -p[..., 1]], axis=-1) * SCALE


def load(fid):
    return trimesh.load(os.path.join(STL, fid + ".stl"))


# ----------------------------------------------------------------------------------------------
# mesh helpers
# ----------------------------------------------------------------------------------------------
def taubin(mesh, iterations=6, lam=0.5, mu=-0.53, clamp=1.5):
    """Volume-preserving smoothing; displacement clamped so decimation slivers cannot spike."""
    v = mesh.vertices.copy()
    v0 = v.copy()
    n = len(v)
    e = mesh.edges_unique
    A = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    deg = np.asarray(A.sum(1)).ravel()
    deg[deg == 0] = 1
    for _ in range(iterations):
        for f in (lam, mu):
            v = v + f * (A @ v / deg[:, None] - v)
    d = v - v0
    L = np.linalg.norm(d, axis=1)
    s = np.minimum(1, clamp / np.maximum(L, 1e-9))
    mesh.vertices = v0 + d * s[:, None]
    return mesh


def decimate(mesh, target):
    if len(mesh.faces) > target:
        v, f = fs.simplify(mesh.vertices.astype(np.float32), mesh.faces.astype(np.int64), target_count=target)
        mesh = trimesh.Trimesh(v, f)
    mesh.update_faces(mesh.nondegenerate_faces())
    mesh.remove_unreferenced_vertices()
    return mesh


# ----------------------------------------------------------------------------------------------
# 1. torso hull
# ----------------------------------------------------------------------------------------------
def build_hull():
    print("hull: loading skin ...")
    m = load("FMA7163")
    v, f = fs.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int64), target_reduction=0.88)
    m = trimesh.Trimesh(v, f)
    P = 3.0
    lo = np.array([-340, -250, 690.0])
    hi = np.array([340, 60, 1650.0])
    shape = np.ceil((hi - lo) / P).astype(int) + 1
    vol = np.zeros(shape, bool)
    pts, _ = trimesh.sample.sample_surface(m, 4_000_000, seed=1)
    idx = np.floor((pts - lo) / P).astype(int)
    idx = idx[np.all((idx >= 0) & (idx < shape), axis=1)]
    vol[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    vol = ndi.binary_closing(vol, iterations=2)

    xs = lo[0] + np.arange(shape[0]) * P
    zs = lo[2] + np.arange(shape[2]) * P
    out = np.zeros_like(vol)
    area = np.zeros(shape[2])
    st = ndi.generate_binary_structure(2, 1)
    for k in range(shape[2]):
        z = zs[k]
        if z < 755:
            continue
        s = ndi.binary_fill_holes(ndi.binary_closing(vol[:, :, k], structure=st, iterations=3))
        if z > 1092:  # arms touch the chest above the armpit: cut them with a slightly slanted plane
            s &= (np.abs(xs) < 152 + max(0, z - 1110) * 0.12)[:, None]
        lab, n = ndi.label(s)
        if n == 0:
            continue
        sizes = ndi.sum(s, lab, range(1, n + 1))
        best, bs = None, 0
        for i in range(1, n + 1):
            ii = np.argwhere(lab == i)
            if abs(xs[ii[:, 0]].mean()) < 100 and sizes[i - 1] > bs:
                best, bs = i, sizes[i - 1]
        if best:
            out[:, :, k] = lab == best
            area[k] = bs
    for k in range(2, shape[2] - 2):  # repair slices where hole filling failed
        if area[k] > 0:
            nb = np.median([a for a in area[k - 2:k + 3] if a > 0])
            if area[k] < 0.85 * nb:
                out[:, :, k] = out[:, :, k - 1] | out[:, :, k + 1] if area[k - 1] >= 0.85 * nb else out[:, :, k - 1]
    out = ndi.binary_opening(out, iterations=2)
    lab, n = ndi.label(out)
    out = lab == (1 + np.argmax(ndi.sum(out, lab, range(1, n + 1))))
    sm = ndi.gaussian_filter(out.astype(np.float32), [1.8, 1.8, 3.0])
    verts, faces, _, _ = measure.marching_cubes(sm, 0.5)
    hull = trimesh.Trimesh(verts * P + lo, faces)
    hull = decimate(hull, 24000)
    taubin(hull, iterations=8, clamp=4)
    hull.fix_normals()
    return hull


# ----------------------------------------------------------------------------------------------
# 2. organs  (name: FMA ids, target triangles)
# ----------------------------------------------------------------------------------------------
ORGANS = {
    "esophagus": (["FMA7131"], 2600),
    "stomach": (["FMA7148"], 7000),
    "duodenum": (["FMA7206"], 5000),
    "colon": (["FMA14543nsn", "FMA14542"], 18000),
    "rectum": (["FMA14544", "FMA21930"], 4500),
    "liver": (["FMA7197"], 10000),
    "gallbladder": (["FMA7202"], 3000),
    "pancreas": (["FMA7198nsn"], 5000),
    "spleen": (["FMA7196"], 4000),
    "heart": (["FMA7274"], 24000),
    "lungRight": (["FMA7333", "FMA7383", "FMA7337"], 18000),
    "lungLeft": (["FMA7370", "FMA7371"], 15000),
    "trachea": (["FMA7394", "FMA7409"], 16000),
    "kidneyRight": (["FMA7204"], 5000),
    "kidneyLeft": (["FMA7205"], 5000),
    "adrenals": (["FMA15629", "FMA15630"], 3000),
    "ureters": (["FMA15571", "FMA15572"], 3000),
    "bladder": (["FMA15900"], 3000),
    "aorta": (["FMA3736", "FMA3768", "FMA3784", "FMA14765", "FMA14766", "FMA3932nsn",
               "FMA3941", "FMA4058", "FMA3953", "FMA4694"], 20000),
    "venaCava": (["FMA4720", "FMA10951", "FMA21387", "FMA21388", "FMA4751", "FMA4761"], 10000),
    "splenicVein": (["FMA14331", "FMA14332"], 1600),
    "visceralArteries": (["FMA14749", "FMA14750", "FMA50737", "FMA14773"], 4000),
    "renalArteries": (["FMA14752", "FMA14753"], 3000),
    "renalVeins": (["FMA14335", "FMA14336"], 2000),
    "pulmonaryArteries": (["FMA66326"], 22000),
    "pulmonaryVeins": (["FMA66643"], 18000),
    "mandible": (["FMA52748"], 5000),
}


def build_organ(ids, target):
    m = trimesh.util.concatenate([load(i) for i in ids])
    m.merge_vertices()
    m = decimate(m, target)
    taubin(m)
    return m


# ----------------------------------------------------------------------------------------------
# 3. centerlines
# ----------------------------------------------------------------------------------------------
def skel_graph(m, pitch=1.5):
    vg = m.voxelized(pitch).fill()
    mat = ndi.binary_closing(np.pad(vg.matrix, 2), iterations=1)
    origin = vg.transform[:3, 3] - 2 * pitch
    sk = skeletonize(mat)
    pts = np.argwhere(sk)
    index = {tuple(p): i for i, p in enumerate(pts)}
    G = nx.Graph()
    offs = [(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) != (0, 0, 0)]
    for i, p in enumerate(pts):
        for o in offs:
            j = index.get((p[0] + o[0], p[1] + o[1], p[2] + o[2]))
            if j is not None and j > i:
                G.add_edge(i, j, weight=float(np.linalg.norm(o)) * pitch)
    G = G.subgraph(max(nx.connected_components(G), key=len)).copy()
    dt = ndi.distance_transform_edt(mat) * pitch
    return G, pts * pitch + origin, dt[tuple(pts.T)]


def nearest(G, W, p):
    n = list(G.nodes)
    return n[int(np.argmin(np.linalg.norm(W[n] - np.asarray(p), axis=1)))]


def path_between(m, start=None, end=None, pitch=1.5):
    """Skeleton path. start/end None -> graph diameter, oriented so it starts near `start`."""
    G, W, R = skel_graph(m, pitch)
    if start is not None:
        s = nearest(G, W, start)
    else:
        d = nx.single_source_dijkstra_path_length(G, next(iter(G.nodes)))
        s = max(d, key=d.get)
    if end is not None:
        e = nearest(G, W, end)
    else:
        d = nx.single_source_dijkstra_path_length(G, s)
        e = max(d, key=d.get)
    path = nx.dijkstra_path(G, s, e)
    return W[path], R[path]


def diameter_path(m, near_start):
    P, R = path_between(m)
    if np.linalg.norm(P[-1] - near_start) < np.linalg.norm(P[0] - near_start):
        P, R = P[::-1], R[::-1]
    return P, R


def tree_routes(m, root_hint, n_tips, pitch=1.5):
    """Routes root -> n well-spread skeleton tips (for vessel trees)."""
    G, W, R = skel_graph(m, pitch)
    ends = [n for n in G.nodes if G.degree(n) == 1]
    root = min(ends, key=lambda n: np.linalg.norm(W[n] - root_hint))
    dist, paths = nx.single_source_dijkstra(G, root)
    cand = [n for n in ends if n != root and dist[n] > 40]
    tips = [max(cand, key=lambda n: dist[n])]
    while len(tips) < min(n_tips, len(cand)):
        tips.append(max(cand, key=lambda n: min(np.linalg.norm(W[n] - W[t]) for t in tips)))
    return [(W[paths[t]], R[paths[t]]) for t in tips]


def tidy(P, R, step=2.5, window=7):
    """Moving-average smooth (keeps end points) + resample by arc length."""
    P = np.asarray(P, float)
    R = np.asarray(R, float)
    if len(P) > window:
        k = np.ones(window) / window
        Ps = np.stack([np.convolve(np.pad(P[:, i], window // 2, mode="edge"), k, "valid") for i in range(3)], 1)
        Rs = np.convolve(np.pad(R, window // 2, mode="edge"), k, "valid")
        Ps[0], Ps[-1] = P[0], P[-1]
        P, R = Ps, Rs
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    s = np.r_[0, np.cumsum(seg)]
    if s[-1] < step:
        return P, R
    t = np.linspace(0, s[-1], max(2, int(s[-1] / step)))
    P = np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)
    R = np.interp(t, s, R)
    return P, R



# ----------------------------------------------------------------------------------------------
# small intestine: BodyParts3D models jejunum/ileum as a fused cluster of blobs with no continuous
# lumen, so we keep their *volume* and grow a smooth coiled tube inside it (differential growth:
# springs + repulsion between loops + confinement to the volume's signed distance field).
# ----------------------------------------------------------------------------------------------
class SDF:
    def __init__(self, meshes, pitch=2.0, pad=10):
        m = trimesh.util.concatenate(meshes)
        self.lo = m.bounds[0] - pad
        self.p = pitch
        shape = np.ceil((m.bounds[1] + pad - self.lo) / pitch).astype(int) + 1
        inside = np.zeros(shape, bool)
        for mm in meshes:
            vg = mm.voxelized(pitch).fill()
            ii = np.round((np.argwhere(vg.matrix) * pitch + vg.transform[:3, 3] - self.lo) / pitch).astype(int)
            inside[ii[:, 0], ii[:, 1], ii[:, 2]] = True
        inside = ndi.binary_fill_holes(ndi.binary_closing(inside, iterations=3))
        self.d = (ndi.distance_transform_edt(inside) - ndi.distance_transform_edt(~inside)) * pitch
        self.g = np.gradient(self.d)

    def __call__(self, P):
        c = ((P - self.lo) / self.p).T
        d = ndi.map_coordinates(self.d, c, order=1, mode="nearest")
        g = np.stack([ndi.map_coordinates(gg, c, order=1, mode="nearest") for gg in self.g], 1)
        return d, g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)


def resample_n(P, N):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, s[-1], N)
    return np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)


def curve_len(P):
    return float(np.sum(np.linalg.norm(np.diff(P, axis=0), axis=1)))


def growth_step(P, field, rest, R, margin, lapw, skip, rng, kspring=0.4, maxmove=1.0, noise=0.03):
    F = np.zeros_like(P)
    pairs = cKDTree(P).query_pairs(R, output_type="ndarray")
    if len(pairs):
        i, j = pairs[:, 0], pairs[:, 1]
        ok = np.abs(i - j) > skip
        i, j = i[ok], j[ok]
        d = P[i] - P[j]
        L = np.linalg.norm(d, axis=1) + 1e-9
        f = ((R - L) / R)[:, None] * d / L[:, None] * 0.8
        np.add.at(F, i, f)
        np.add.at(F, j, -f)
    d = P[1:] - P[:-1]
    L = np.linalg.norm(d, axis=1) + 1e-9
    sf = ((L - rest) / L)[:, None] * d * kspring
    F[:-1] += sf
    F[1:] -= sf
    lap = np.zeros_like(P)
    lap[1:-1] = (P[:-2] + P[2:]) / 2 - P[1:-1]
    F += lapw * lap
    sd, g = field(P)
    bad = sd < margin
    F[bad] += g[bad] * np.minimum(margin - sd[bad], 6)[:, None] * 0.6
    F += rng.normal(0, noise, P.shape)
    F[0] = 0
    F[-1] = 0
    F *= np.minimum(1, maxmove / (np.linalg.norm(F, axis=1, keepdims=True) + 1e-9))
    return P + F


def grow_small_intestine(start, end, target=2400, R=23.0, step=4.0, margin=9.0, seed=0):
    field = SDF([load("FMA7207"), load("FMA7208")])
    rng = np.random.default_rng(seed)
    skip = int(np.ceil(R / step * 1.6))
    # guide: jejunum upper-left, ileum lower-right / pelvis, ending at the ileocecal junction
    guide = np.array([start, [80, -140, 1020], [60, -150, 1000], [0, -150, 1010], [-60, -150, 1000],
                      [-50, -150, 960], [30, -150, 950], [80, -140, 900], [20, -140, 860], [-50, -140, 880], end], float)
    P = resample_n(guide, int(curve_len(guide) / step))
    while curve_len(P) < target:                       # grow
        for _ in range(20):
            P = growth_step(P, field, step * 1.3, R, margin, 0.04, skip, rng)
        P = resample_n(P, int(curve_len(P) / step))
    N = int(target / step)
    P = resample_n(P, N)
    rest = target / (N - 1)
    for it in range(1500):                             # relax at fixed length
        P = growth_step(P, field, rest, R, margin, 0.04, skip, rng)
        if it % 100 == 0:
            P = resample_n(P, N)
    rest = curve_len(P) / (N - 1)
    for it in range(800):                              # stiffen + de-noise
        P = growth_step(P, field, rest, R, margin, 0.15, skip, rng, kspring=0.5, maxmove=0.6)
        if it % 100 == 0:
            P = resample_n(P, N)
    Ps = P.copy()
    Ps[1:-1] = gaussian_filter1d(P, 2.0, axis=0, mode="nearest")[1:-1]
    return Ps


def tube_mesh(P, r, seg=18):
    P = np.asarray(P, float)
    n = len(P)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = np.zeros_like(P)
    a = np.cross(T[0], [0, 0, 1.0])
    N[0] = a / np.linalg.norm(a)
    for i in range(1, n):  # parallel transport frames
        v = N[i - 1] - np.dot(N[i - 1], T[i]) * T[i]
        N[i] = v / np.linalg.norm(v)
    B = np.cross(T, N)
    r = np.broadcast_to(r, (n,))
    ang = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = (P[:, None, :] + r[:, None, None] * (np.cos(ang)[None, :, None] * N[:, None, :]
                                             + np.sin(ang)[None, :, None] * B[:, None, :])).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(seg), indexing="ij")
    a = (i * seg + j).ravel()
    b = (i * seg + (j + 1) % seg).ravel()
    F = np.concatenate([np.stack([a, a + seg, b], 1), np.stack([b, a + seg, b + seg], 1)])
    # caps so the open ends read as closed
    c0, c1 = len(V), len(V) + 1
    V = np.vstack([V, P[0], P[-1]])
    ring0 = np.arange(seg)
    ring1 = (n - 1) * seg + np.arange(seg)
    F = np.concatenate([F, np.stack([np.full(seg, c0), np.roll(ring0, -1), ring0], 1),
                        np.stack([np.full(seg, c1), ring1, np.roll(ring1, -1)], 1)])
    m = trimesh.Trimesh(V, F, process=False)
    m.fix_normals()
    return m


def main():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

    meshes = {"body": build_hull()}
    for name, (ids, target) in ORGANS.items():
        meshes[name] = build_organ(ids, target)
        print(f"organ {name:18s} {len(meshes[name].faces):6d} tris")

    # ---------------- centerlines (BodyParts3D mm) ----------------
    C = {}

    def put(name, P, R, **kw):
        P, R = tidy(P, R, **kw)
        C[name] = (P, R)
        L = np.sum(np.linalg.norm(np.diff(P, axis=0), axis=1))
        print(f"line {name:22s} {len(P):4d} pts  {L:6.0f} mm   {P[0].round()} -> {P[-1].round()}")

    single = lambda *ids: trimesh.util.concatenate([load(i) for i in ids])

    # gut, in order of food travel
    put("esophagus", *diameter_path(single("FMA7131"), [0, -98, 1410]))
    eso_end = C["esophagus"][0][-1]
    duo_P, duo_R = path_between(single("FMA7206"), start=[-28, -138, 1089], end=[40, -134, 1047])
    P, R = path_between(single("FMA7148"), start=[30, -110, 1160], end=[-10, -158, 1084])
    # skeleton stops short of the pyloric canal: continue through the antrum to the duodenum
    tail = np.array([[8, -168, 1081], [-8, -160, 1085], [-20, -148, 1088], duo_P[0]])
    P = np.vstack([eso_end, P, tail])
    R = np.r_[R[0], R, [14, 11, 8, duo_R[0]]]
    put("stomach", P, R)
    put("duodenum", duo_P, duo_R)
    duo_end = C["duodenum"][0][-1]
    print("growing small intestine (takes a minute) ...")
    si = grow_small_intestine(duo_end, [-72, -126, 926])
    si = np.vstack([si, [-79, -128, 921]])  # into the cecum (ileocecal valve)
    k = int(len(si) * 0.4)                   # jejunum ~ 2/5, ileum ~ 3/5
    rad = np.linspace(9.5, 8.5, len(si))
    put("jejunum", si[:k + 1], rad[:k + 1], window=1)
    put("ileum", si[k:], rad[k:], window=1)
    meshes["jejunum"] = tube_mesh(si[:k + 1], rad[:k + 1])
    meshes["ileum"] = tube_mesh(si[k:], rad[k:])
    put("colon", *path_between(single("FMA14543nsn"), start=[-81, -129, 918], end=[9, -81, 868]))
    put("rectum", *diameter_path(single("FMA14544"), [2, -60, 872]))

    # systemic arteries: aorta + branches as root->tip routes
    aorta_tree = single("FMA3736", "FMA3768", "FMA3784", "FMA14765", "FMA14766",
                        "FMA3932nsn", "FMA3941", "FMA4058", "FMA3953", "FMA4694")
    G, W, R = skel_graph(aorta_tree)
    root = nearest(G, W, [10, -122, 1250])
    tips = {
        "aortaToRightIliac": [-35, -118, 915], "aortaToLeftIliac": [36, -116, 915],
        "aortaToRightCarotid": [-15, -112, 1385], "aortaToLeftCarotid": [17, -104, 1385],
        "aortaToRightSubclavian": [-82, -103, 1354], "aortaToLeftSubclavian": [87, -96, 1345],
    }
    for name, tip in tips.items():
        p = nx.dijkstra_path(G, root, nearest(G, W, tip))
        put(name, W[p], R[p])

    for name, fid, near in [("renalArteryRight", "FMA14752", [10, -110, 1060]),
                            ("renalArteryLeft", "FMA14753", [10, -110, 1060]),
                            ("renalVeinRight", "FMA14335", [-60, -100, 1050]),
                            ("renalVeinLeft", "FMA14336", [48, -90, 1060]),
                            ("ivc", "FMA10951", [-15, -118, 962]),
                            ("svc", "FMA4720", [-15, -115, 1320]),
                            ("brachioVeinRight", "FMA4751", [-30, -115, 1360]),
                            ("brachioVeinLeft", "FMA4761", [28, -115, 1358]),
                            ("iliacVeinRight", "FMA21387", [-30, -110, 913]),
                            ("iliacVeinLeft", "FMA21388", [25, -110, 913]),
                            ("splenicVein", "FMA14331", [96, -90, 1100]),
                            ("smvStub", "FMA14332", [0, -140, 1044]),
                            ("smaStub", "FMA14749", [5, -125, 1070]),
                            ("celiac", "FMA50737", [5, -112, 1080]),
                            ("ureterRight", "FMA15571", [-60, -80, 1085]),
                            ("ureterLeft", "FMA15572", [55, -75, 1095]),
                            ("pancreaticDuct", "FMA10419", [60, -115, 1085])]:
        put(name, *diameter_path(load(fid), np.array(near)))

    # pulmonary trees
    for i, (P, R) in enumerate(tree_routes(load("FMA66326"), np.array([12, -150, 1240]), 14)):
        put(f"pulmArtery{i}", P, R)
    veins = load("FMA66643").split(only_watertight=False)
    k = 0
    for comp in veins:
        for P, R in tree_routes(comp, np.array([20, -95, 1235]), 4):
            put(f"pulmVein{k}", P[::-1], R[::-1])  # tip -> left atrium
            k += 1

    # ---------------- landmarks ----------------
    heart = meshes["heart"]
    hv = heart.vertices
    base = np.array([10, -110, 1270.0])
    apex = hv[np.argmax((hv - base) @ np.array([0.45, -0.55, -0.7]))]
    landmarks = {
        "heartCentroid": heart.centroid, "heartApex": apex,
        "liverCentroid": meshes["liver"].centroid, "mandibleCentroid": meshes["mandible"].centroid,
    }

    # ---------------- export ----------------
    scene = trimesh.Scene()
    for name, m in meshes.items():
        m = m.copy()
        m.vertices = to_scene(m.vertices)
        m.fix_normals()
        _ = m.vertex_normals
        scene.add_geometry(m, node_name=name, geom_name=name)
    scene.export(OUT_GLB, include_normals=True)
    print("wrote", OUT_GLB, os.path.getsize(OUT_GLB) // 1024, "KB")

    out = {"units": "1 = 10 cm, Y up, +Z anterior, +X body's left",
           "source": "BodyParts3D (c) DBCLS, CC BY-SA 2.1 JP - centerlines derived by tools/build_assets.py",
           "lines": {k: {"p": np.round(to_scene(P), 4).ravel().tolist(), "r": np.round(R * SCALE, 4).tolist()}
                     for k, (P, R) in C.items()},
           "landmarks": {k: np.round(to_scene(v), 4).tolist() for k, v in landmarks.items()}}
    with open(OUT_JSON, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print("wrote", OUT_JSON, os.path.getsize(OUT_JSON) // 1024, "KB")


if __name__ == "__main__":
    main()
