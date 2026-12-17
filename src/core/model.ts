import type * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { create } from 'zustand'

/** The anatomy model: glTF JSON with its (meshopt-compressed) buffer embedded as a data: URI. */
export const MODEL_URL = `${import.meta.env.BASE_URL}models/anatomy.gltf.json`

export const useModelProgress = create<{ received: number; total: number; error: string | null; nodes: number }>(() => ({
  received: 0,
  total: 0,
  error: null,
  nodes: 0,
}))

async function fetchText(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  const total = Number(res.headers.get('content-length')) || 0
  useModelProgress.setState({ total })
  if (!res.body) return res.text()
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    useModelProgress.setState({ received })
  }
  const all = new Uint8Array(received)
  let o = 0
  for (const c of chunks) {
    all.set(c, o)
    o += c.length
  }
  return new TextDecoder().decode(all)
}

function base64ToBytes(b64: string) {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

const align4 = (n: number) => (n + 3) & ~3

/**
 * Turn glTF JSON with an embedded first buffer back into an in-memory GLB. Strict hosts (such as a
 * claude.ai artifact) forbid fetching data: URIs, which is what GLTFLoader would otherwise do.
 */
function toGLB(json: { buffers?: { uri?: string }[] }) {
  let bin: Uint8Array | null = null
  const buffers = json.buffers ?? []
  buffers.forEach((b, i) => {
    if (typeof b.uri !== 'string' || !b.uri.startsWith('data:')) return
    if (i !== 0) throw new Error('only the first buffer may be embedded')
    bin = base64ToBytes(b.uri.slice(b.uri.indexOf(',') + 1))
    delete b.uri
  })
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLen = align4(text.length)
  const binBytes = bin as Uint8Array | null
  const binLen = binBytes ? align4(binBytes.length) : 0
  const total = 12 + 8 + jsonLen + (binBytes ? 8 + binLen : 0)
  const out = new ArrayBuffer(total)
  const dv = new DataView(out)
  const u8 = new Uint8Array(out)
  dv.setUint32(0, 0x46546c67, true) // 'glTF'
  dv.setUint32(4, 2, true)
  dv.setUint32(8, total, true)
  dv.setUint32(12, jsonLen, true)
  dv.setUint32(16, 0x4e4f534a, true) // 'JSON'
  u8.set(text, 20)
  u8.fill(0x20, 20 + text.length, 20 + jsonLen)
  if (binBytes) {
    const o = 20 + jsonLen
    dv.setUint32(o, binLen, true)
    dv.setUint32(o + 4, 0x004e4942, true) // 'BIN\0'
    u8.set(binBytes, o + 8)
  }
  return out
}

async function load() {
  const json = JSON.parse(await fetchText(MODEL_URL))
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(toGLB(json), '')
  gltf.scene.updateMatrixWorld(true)
  const nodes: Record<string, THREE.Object3D> = {}
  gltf.scene.traverse((o) => {
    if (o.name && !nodes[o.name]) nodes[o.name] = o
  })
  useModelProgress.setState({ nodes: Object.keys(nodes).length })
  return nodes
}

let promise: Promise<Record<string, THREE.Object3D>> | null = null

/** Starts (once) and returns the model load; nodes are keyed by glTF node name. Use with React's use(). */
export function loadModel() {
  promise ??= load().catch((e: unknown) => {
    useModelProgress.setState({ error: e instanceof Error ? e.message : String(e) })
    throw e
  })
  return promise
}
