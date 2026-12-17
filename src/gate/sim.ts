import * as THREE from 'three'
import { ease } from '../design/motion'
import { levelAt, type Behaviour, type Transport } from './behaviour'
import type { CrossingSite } from './villus'

/**
 * The substances at the villus as particles: they arrive with the mother's blood (or bloom from
 * where the user dropped them), reach the cell layer, get through it the way their transport mode
 * says (gate/behaviour.ts) and leave with the baby's blood. Pure simulation, no rendering: the
 * scene copies `pos`, `size`, `glow` and the site arrays into instanced meshes every frame.
 *
 * Allocation-free per frame: typed arrays sized once, module-level scratch vectors.
 */
export const PHASE = { free: 0, bloom: 1, approach: 2, queue: 3, cross: 4, inside: 5, leave: 6, pass: 7, back: 8 } as const

/** speed of the mother's blood carrying a substance to the layer (units/s) */
const APPROACH_SPEED = 0.8
/** speed of the baby's blood in the capillaries (units/s), the same as its red cells */
export const FETAL_SPEED = 0.3
const PASS_TIME = 2.6
/** distance of a dedicated carrier's lane of mother's blood from the layer */
const LANE = 0.26
/** seconds a particle takes into the capillary before its own pace on the baby's side applies */
const INTO_VESSEL = 0.45
/** about how long a particle that diffuses back stays on the baby's side first (s) */
const BACK_AFTER = 0.9
/** spacing of a queue of particles waiting at a transporter */
const QUEUE_SPACE = 0.034
const LEAVE_TIME = 1.4
const FADE_OUT = 1.2

export interface SimGeometry {
  sites: CrossingSite[]
  /** the mother's blood streams; particles brought by the blood start on them */
  streams: { at: (u: number, out: THREE.Vector3) => THREE.Vector3 }[]
}

export interface StartOptions {
  /** local point where the user let go: the first wave blooms there; null = arrive with the blood */
  cloud: THREE.Vector3 | null
  /** keep supplying from the mother's blood (false: one wave, then settle, for reduced motion) */
  loop: boolean
  /** particles in the first wave */
  firstWave: number
  /** seconds simulated at once, so a journey close-up opens mid-flow */
  prewarm?: number
}

// scratch
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3()
const TAN = new THREE.Vector3()

const bez = (p0: Float32Array, c1: Float32Array, c2: Float32Array, p3: Float32Array, o: number, t: number, out: THREE.Vector3) => {
  const u = 1 - t
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
  return out.set(
    a * p0[o] + b * c1[o] + c * c2[o] + d * p3[o],
    a * p0[o + 1] + b * c1[o + 1] + c * c2[o + 1] + d * p3[o + 1],
    a * p0[o + 2] + b * c1[o + 2] + c * c2[o + 2] + d * p3[o + 2],
  )
}
const put = (arr: Float32Array, o: number, v: THREE.Vector3) => {
  arr[o] = v.x
  arr[o + 1] = v.y
  arr[o + 2] = v.z
}

export class GateSim {
  readonly capacity: number
  readonly geo: SimGeometry
  /** seconds since start() */
  t = 0
  kinds: Behaviour[] = []

  // particles
  readonly phase: Uint8Array
  readonly kind: Uint8Array
  readonly site: Int16Array
  readonly t0: Float32Array
  readonly dur: Float32Array
  readonly tCross: Float32Array
  readonly born: Float32Array
  readonly seed: Float32Array
  readonly through: Uint8Array
  readonly turn: Uint8Array
  /** diffuses back out from the baby's side (two-way diffusion) */
  readonly goesBack: Uint8Array
  readonly queueK: Float32Array
  readonly p0: Float32Array
  readonly c1: Float32Array
  readonly c2: Float32Array
  readonly p3: Float32Array
  /** outputs */
  readonly pos: Float32Array
  readonly size: Float32Array
  readonly glow: Float32Array
  /** velocity of the last step (local units per second), for the streaks; kept while paused */
  readonly vel: Float32Array
  /** 0..1: how far the particle has arrived on the baby's side (its ring) */
  readonly arrived: Float32Array

  // sites
  /** index into kinds of the kind that uses each site, -1 = none */
  readonly siteKind: Int8Array
  readonly siteNext: Float32Array
  readonly sitePhase: Float32Array
  readonly pumpIdx: Int32Array
  readonly pumpLoad: Uint8Array
  /** outputs: 0..1 how busy a site looks, and a beat pulse for pumps */
  readonly siteAct: Float32Array
  readonly sitePulse: Float32Array

  private kindSites: number[][] = []
  /** the same lists split by face: [left, right] */
  private kindSideSites: [number[], number[]][] = []
  private supplyAcc: number[] = []
  private loop = true
  private rand: () => number
  /** test hook: called when a particle starts through the layer */
  onCross: ((i: number, site: number, t: number) => void) | null = null
  /** test hook: called when a particle starts back out from the baby's side */
  onBack: ((i: number, site: number, t: number) => void) | null = null

  constructor(geo: SimGeometry, capacity: number, rand: () => number = Math.random) {
    this.geo = geo
    this.capacity = capacity
    this.rand = rand
    const n = capacity
    this.phase = new Uint8Array(n)
    this.kind = new Uint8Array(n)
    this.site = new Int16Array(n)
    this.t0 = new Float32Array(n)
    this.dur = new Float32Array(n)
    this.tCross = new Float32Array(n)
    this.born = new Float32Array(n)
    this.seed = new Float32Array(n)
    this.through = new Uint8Array(n)
    this.turn = new Uint8Array(n)
    this.goesBack = new Uint8Array(n)
    this.queueK = new Float32Array(n)
    this.p0 = new Float32Array(n * 3)
    this.c1 = new Float32Array(n * 3)
    this.c2 = new Float32Array(n * 3)
    this.p3 = new Float32Array(n * 3)
    this.pos = new Float32Array(n * 3)
    this.size = new Float32Array(n)
    this.glow = new Float32Array(n)
    this.vel = new Float32Array(n * 3)
    this.arrived = new Float32Array(n)
    const m = geo.sites.length
    this.siteKind = new Int8Array(m).fill(-1)
    this.siteNext = new Float32Array(m)
    this.sitePhase = new Float32Array(m)
    this.pumpIdx = new Int32Array(m)
    this.pumpLoad = new Uint8Array(m)
    this.siteAct = new Float32Array(m)
    this.sitePulse = new Float32Array(m)
  }

  /** Which substances are shown; assigns crossing sites to each by its transport mode. */
  configure(kinds: Behaviour[]) {
    this.kinds = kinds.slice(0, 8)
    this.siteKind.fill(-1)
    this.kindSites = this.kinds.map(() => [])
    this.supplyAcc = this.kinds.map(() => 0)
    const all = this.geo.sites.map((_, i) => i)
    const left = all.filter((i) => this.geo.sites[i].side < 0)
    const right = all.filter((i) => this.geo.sites[i].side > 0)
    this.kinds.forEach((k, ki) => {
      const tr = k.transport
      if (tr.sites === 'anywhere') {
        this.kindSites[ki] = all
        return
      }
      // evenly spread over both faces, alternating sides, skipping sites another kind holds
      const want = Math.min(tr.siteCount, all.length)
      const picks: number[] = []
      const perSide = [Math.ceil(want / 2), Math.floor(want / 2)]
      ;[left, right].forEach((list, s) => {
        const free = list.filter((i) => this.siteKind[i] === -1)
        const pool = free.length >= perSide[s] ? free : list
        for (let j = 0; j < perSide[s]; j++) picks.push(pool[Math.floor(((j + 0.5 + (s ? 0.25 : 0)) / perSide[s]) * pool.length) % pool.length])
      })
      for (const i of picks) this.siteKind[i] = ki
      this.kindSites[ki] = picks
    })
    this.kindSideSites = this.kindSites.map((list) => [
      list.filter((i) => this.geo.sites[i].side < 0),
      list.filter((i) => this.geo.sites[i].side > 0),
    ])
  }

  start(opts: StartOptions) {
    this.t = 0
    this.loop = opts.loop
    this.phase.fill(PHASE.free)
    this.size.fill(0)
    this.glow.fill(0)
    this.siteNext.fill(0)
    this.pumpIdx.fill(0)
    this.pumpLoad.fill(0)
    this.siteAct.fill(0)
    this.sitePulse.fill(0)
    for (let s = 0; s < this.sitePhase.length; s++) this.sitePhase[s] = this.rand()
    this.supplyAcc = this.kinds.map(() => 0)
    if (!this.kinds.length) return
    const n = Math.min(opts.firstWave, this.capacity)
    for (let j = 0; j < n; j++) {
      const i = this.alloc()
      if (i < 0) break
      const k = j % this.kinds.length
      if (opts.cloud) this.spawnBloom(i, k, opts.cloud, j / Math.max(1, n - 1))
      else this.spawnFromBlood(i, k, -this.rand() * 2.2)
    }
    const onCross = this.onCross, onBack = this.onBack
    this.onCross = this.onBack = null
    for (let w = opts.prewarm ?? 0; w > 0; w -= 1 / 30) this.step(1 / 30)
    this.onCross = onCross
    this.onBack = onBack
  }

  /** advance by dt seconds (already scaled by the caller for pause / reduced motion) */
  step(dt: number) {
    if (dt <= 0) {
      this.writeOutputs(0)
      return
    }
    const now = (this.t += dt)
    // the mother's blood keeps bringing more while it crosses
    for (let k = 0; k < this.kinds.length; k++) {
      const tr = this.kinds[k].transport
      const window = this.loop ? Infinity : 3
      if (now > window) continue
      const level = tr.levels ? levelAt(tr.levels.mother, now) : 1
      this.supplyAcc[k] += tr.supply * level * dt
      while (this.supplyAcc[k] >= 1) {
        this.supplyAcc[k] -= 1
        const i = this.alloc()
        if (i < 0) break
        this.spawnFromBlood(i, k, 0)
      }
    }
    for (let i = 0; i < this.capacity; i++) this.advance(i, now)
    this.writeOutputs(dt)
  }

  /** current count of particles on the baby's side (for tests and the level glyph) */
  insideCount(kind = -1) {
    let c = 0
    for (let i = 0; i < this.capacity; i++) if (this.phase[i] === PHASE.inside && (kind < 0 || this.kind[i] === kind)) c++
    return c
  }

  // ----------------------------------------------------------------------------------------------

  private alloc() {
    for (let i = 0; i < this.capacity; i++) if (this.phase[i] === PHASE.free) return i
    return -1
  }

  private transport(i: number): Transport {
    return this.kinds[this.kind[i]].transport
  }

  private spawnBloom(i: number, k: number, cloud: THREE.Vector3, order: number) {
    const r = this.rand
    this.kind[i] = k
    this.seed[i] = r()
    this.born[i] = this.t
    this.phase[i] = PHASE.bloom
    this.t0[i] = this.t
    // the drop disperses like a drop of ink: the first ones leave at once, the rest drift a little
    // quick, so the mode's own arrangement takes over within a second of the drop
    this.dur[i] = 0.18 + order * 0.5 + r() * 0.12
    const o = i * 3
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), rad = 0.03 + 0.09 * Math.cbrt(r())
    A.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th))
    B.copy(cloud).addScaledVector(A, rad * 0.4)
    put(this.p0, o, B)
    B.copy(cloud).addScaledVector(A, rad + 0.05)
    put(this.p3, o, B)
  }

  private spawnFromBlood(i: number, k: number, delay: number) {
    const r = this.rand
    this.kind[i] = k
    this.seed[i] = r()
    let forced = -1
    if (this.kinds[k].transport.approach === 'pluck') {
      // a lane of the mother's blood running up past a dedicated carrier, which catches from it
      forced = this.pickSite(i, r() < 0.5 ? -1 : 1)
      const st = this.geo.sites[forced]
      A.copy(st.out).addScaledVector(st.normal, LANE)
      A.y -= 0.45 + r() * 0.55
    } else {
      const streams = this.geo.streams
      streams[Math.floor(r() * streams.length)].at(0.12 + r() * 0.28, A)
    }
    put(this.p0, i * 3, A)
    this.born[i] = this.t + Math.max(0, -delay)
    this.beginApproach(i, this.t + Math.max(0, -delay), forced)
  }

  /** a site on the particle's own side of the villus (it never cuts across the opening) */
  private pickSite(i: number, side: number): number {
    const k = this.kind[i]
    const sides = this.kindSideSites[k]
    const own = sides ? sides[side < 0 ? 0 : 1] : []
    const list = own.length ? own : this.kindSites[k]
    const tr = this.transport(i)
    if (!list.length) return 0
    if (tr.sites === 'transporters') {
      // the least busy of two: queues stay short and the stream stays even
      const a = list[Math.floor(this.rand() * list.length)], b = list[Math.floor(this.rand() * list.length)]
      return this.siteNext[a] <= this.siteNext[b] ? a : b
    }
    return list[Math.floor(this.rand() * list.length)]
  }

  /** when the particle's turn at site s would come if it arrived at `arrival` (no booking) */
  private peek(i: number, s: number, arrival: number): number {
    const tr = this.transport(i)
    if (tr.sites === 'anywhere' || tr.cadence <= 0) return arrival
    if (tr.passage === 'pumped') {
      const ph = this.sitePhase[s] * tr.cadence
      let n = Math.max(this.pumpIdx[s], Math.ceil((arrival - ph) / tr.cadence))
      if (n === this.pumpIdx[s] && this.pumpLoad[s] >= tr.batch) n++
      return ph + n * tr.cadence
    }
    return Math.max(arrival, this.siteNext[s])
  }

  /** books the particle's turn at its site; returns the time it starts through the layer */
  private schedule(i: number, s: number, arrival: number): number {
    const tr = this.transport(i)
    if (tr.sites === 'anywhere' || tr.cadence <= 0) {
      this.queueK[i] = 0
      return arrival
    }
    if (tr.passage === 'pumped') {
      const ph = this.sitePhase[s] * tr.cadence
      let n = Math.max(this.pumpIdx[s], Math.ceil((arrival - ph) / tr.cadence))
      if (n > this.pumpIdx[s]) {
        this.pumpIdx[s] = n
        this.pumpLoad[s] = 0
      }
      if (this.pumpLoad[s] >= tr.batch) {
        n = ++this.pumpIdx[s]
        this.pumpLoad[s] = 0
      }
      this.queueK[i] = this.pumpLoad[s]++
      return ph + n * tr.cadence
    }
    const tc = Math.max(arrival, this.siteNext[s])
    this.siteNext[s] = tc + tr.cadence
    this.queueK[i] = (tc - arrival) / tr.cadence
    return tc
  }

  /** where a waiting particle sits, `k` places back in the queue */
  private queuePos(i: number, s: number, k: number, out: THREE.Vector3) {
    const st = this.geo.sites[s]
    const tr = this.transport(i)
    out.copy(st.out)
    if (tr.passage === 'pumped') {
      // gathered round the pump's mouth
      TAN.crossVectors(st.face, st.normal).normalize()
      const a = (k / Math.max(1, tr.batch)) * Math.PI * 2 + this.seed[i]
      out.addScaledVector(st.normal, 0.03 + 0.008 * Math.cos(a)).addScaledVector(TAN, 0.022 * Math.sin(a))
    } else out.addScaledVector(st.normal, QUEUE_SPACE * k)
    return out
  }

  private beginApproach(i: number, now: number, forced = -1) {
    const tr = this.transport(i)
    const r = this.rand
    const o = i * 3
    const s = forced >= 0 ? forced : this.pickSite(i, this.p0[o])
    this.site[i] = s
    this.through[i] = r() < tr.getsThrough ? 1 : 0
    this.turn[i] = tr.passage === 'wander' && r() < tr.turnBack ? 1 : 0
    this.goesBack[i] = !this.turn[i] && r() < tr.backflow ? 1 : 0
    const st = this.geo.sites[s]
    // a first estimate of the target to size the trip, then the booked place in the queue
    A.set(this.p0[o], this.p0[o + 1], this.p0[o + 2])
    const dist = A.distanceTo(st.out)
    const dur = Math.max(0.6, (dist * (tr.approach === 'pluck' ? 1.35 : 1.15)) / APPROACH_SPEED) * (0.9 + r() * 0.25)
    const arrival = now + dur
    if (this.peek(i, s, arrival) - arrival > tr.maxWait) {
      this.beginPass(i, now)
      return
    }
    this.tCross[i] = this.schedule(i, s, arrival)
    this.queuePos(i, s, this.queueK[i], B)
    put(this.p3, o, B)
    // swing round the outside of the villus rather than through it
    C.set(A.x, 0, A.z)
    const rr = Math.max(0.001, C.length())
    C.multiplyScalar(1 / rr)
    if (tr.approach === 'pluck') {
      // carried up its lane past the carrier, then caught: a hook back down into it
      D.copy(st.out).addScaledVector(st.normal, LANE)
      D.y += 0.34
      put(this.c1, o, D)
      D.copy(B).addScaledVector(st.normal, 0.1)
      D.y += 0.16
      put(this.c2, o, D)
    } else {
      D.copy(A).addScaledVector(C, 0.22)
      D.y += 0.08
      put(this.c1, o, D)
      D.copy(B).addScaledVector(st.normal, 0.3)
      D.y -= 0.06
      put(this.c2, o, D)
    }
    this.phase[i] = PHASE.approach
    this.t0[i] = now
    this.dur[i] = dur
  }

  /** how far along its way to the baby a particle is, tIn seconds after crossing */
  private insideU(i: number, tIn: number, tr: Transport) {
    // first into the capillary with the blood, then at its own pace there
    const d = FETAL_SPEED * (Math.min(tIn, INTO_VESSEL) + tr.fetalPace * Math.max(0, tIn - INTO_VESSEL))
    return d / Math.max(0.01, this.geo.sites[this.site[i]].inside.length)
  }

  /** every transporter is busy: the mother's blood carries it on, up and away */
  private beginPass(i: number, now: number) {
    const o = i * 3
    A.set(this.p0[o], this.p0[o + 1], this.p0[o + 2])
    C.set(A.x, 0, A.z)
    C.multiplyScalar(1 / Math.max(0.001, C.length()))
    D.copy(A).addScaledVector(C, 0.12)
    D.y += 0.35
    put(this.c1, o, D)
    D.copy(A).addScaledVector(C, 0.24)
    D.y += 0.75
    put(this.c2, o, D)
    D.copy(A).addScaledVector(C, 0.34)
    D.y += 1.1
    put(this.p3, o, D)
    this.phase[i] = PHASE.pass
    this.t0[i] = now
    this.dur[i] = PASS_TIME
  }

  private advance(i: number, now: number) {
    const ph = this.phase[i]
    if (ph === PHASE.free) return
    const o = i * 3
    const k = this.kind[i]
    if (ph === PHASE.bloom) {
      if (now - this.t0[i] >= this.dur[i]) {
        // leave from where the bloom ended
        this.p0[o] = this.pos[o]
        this.p0[o + 1] = this.pos[o + 1]
        this.p0[o + 2] = this.pos[o + 2]
        this.beginApproach(i, now)
      }
      return
    }
    const tr = this.kinds[k].transport
    if (ph === PHASE.approach && now - this.t0[i] >= this.dur[i]) {
      this.phase[i] = PHASE.queue
      this.t0[i] = now
    }
    if (this.phase[i] === PHASE.queue && now >= this.tCross[i]) {
      this.phase[i] = PHASE.cross
      this.t0[i] = this.tCross[i]
      this.dur[i] = tr.crossTime * (tr.passage === 'wander' ? 0.75 + this.seed[i] * 0.6 : 1)
      if (this.onCross) this.onCross(i, this.site[i], this.tCross[i])
    }
    if (this.phase[i] === PHASE.cross && now - this.t0[i] >= this.dur[i]) {
      if (this.turn[i] || !this.through[i]) {
        this.phase[i] = PHASE.leave
        const st = this.geo.sites[this.site[i]]
        put(this.p0, o, st.out)
      } else this.phase[i] = PHASE.inside
      this.t0[i] = now
    }
    const ph2 = this.phase[i]
    if (ph2 === PHASE.inside) {
      const tIn = now - this.t0[i]
      const u = this.insideU(i, tIn, tr)
      const stayOver = tr.fetalStay > 0 && tIn > tr.fetalStay + FADE_OUT
      if (this.goesBack[i] && tIn > BACK_AFTER * (0.6 + this.seed[i])) {
        // two-way diffusion: from where it is now, back across the layer to the mother's side
        this.p0[o] = this.pos[o]
        this.p0[o + 1] = this.pos[o + 1]
        this.p0[o + 2] = this.pos[o + 2]
        this.phase[i] = PHASE.back
        this.t0[i] = now
        this.dur[i] = tr.crossTime * (0.75 + this.seed[i] * 0.6)
        if (this.onBack) this.onBack(i, this.site[i], now)
      } else if (u >= 1 || stayOver) this.phase[i] = PHASE.free
    } else if (ph2 === PHASE.back && now - this.t0[i] >= this.dur[i]) {
      this.phase[i] = PHASE.leave
      put(this.p0, o, this.geo.sites[this.site[i]].out)
      this.t0[i] = now
    } else if (ph2 === PHASE.leave && now - this.t0[i] >= LEAVE_TIME) this.phase[i] = PHASE.free
    else if (ph2 === PHASE.pass && now - this.t0[i] >= this.dur[i]) this.phase[i] = PHASE.free
  }

  private writeOutputs(dt: number) {
    const now = this.t
    const decay = Math.exp(-dt * 6)
    for (let s = 0; s < this.siteAct.length; s++) {
      this.siteAct[s] *= decay
      const kk = this.siteKind[s]
      if (kk >= 0) {
        const tr = this.kinds[kk].transport
        if (tr.passage === 'pumped') {
          // pumps beat on their own rhythm, loaded or not
          const f = (((now / tr.cadence - this.sitePhase[s]) % 1) + 1) % 1
          this.sitePulse[s] = Math.exp(-f * 9)
        } else this.sitePulse[s] = 0
      }
    }
    for (let i = 0; i < this.capacity; i++) {
      const ph = this.phase[i]
      const o = i * 3
      if (ph === PHASE.free) {
        this.size[i] = 0
        this.glow[i] = 0
        this.arrived[i] = 0
        this.vel[o] = this.vel[o + 1] = this.vel[o + 2] = 0
        continue
      }
      const tr = this.kinds[this.kind[i]].transport
      const seed = this.seed[i]
      let size = tr.size
      let glow = 1
      const st = this.geo.sites[this.site[i]]
      if (ph === PHASE.bloom) {
        const f = Math.min(1, (now - this.t0[i]) / Math.max(0.01, this.dur[i]))
        bez(this.p0, this.p0, this.p3, this.p3, o, ease.enter(f), A)
        size *= ease.enter(Math.min(1, (now - this.t0[i]) / 0.3))
        glow = 1.05 - 0.1 * f
      } else if (ph === PHASE.approach) {
        const f = Math.min(1, Math.max(0, (now - this.t0[i]) / this.dur[i]))
        bez(this.p0, this.c1, this.c2, this.p3, o, tr.approach === 'pluck' ? ease.inOut(f) : ease.standard(f), A)
        size *= Math.min(1, Math.max(0, now - this.born[i]) / 0.35)
      } else if (ph === PHASE.queue) {
        const s = this.site[i]
        const kNow = tr.passage === 'pumped' || tr.cadence <= 0 ? this.queueK[i] : Math.max(0, (this.tCross[i] - now) / tr.cadence)
        this.queuePos(i, s, kNow, A)
        if (tr.passage === 'pumped') A.addScaledVector(st.normal, -0.012 * this.sitePulse[s])
        A.x += 0.003 * Math.sin(now * 7 + seed * 30)
        A.y += 0.003 * Math.sin(now * 5.3 + seed * 17)
      } else if (ph === PHASE.cross) {
        const f = Math.min(1, (now - this.t0[i]) / Math.max(0.01, this.dur[i]))
        const s = this.site[i]
        let g: number
        switch (tr.passage) {
          case 'pumped':
            g = ease.enter(f)
            glow = 1 + 0.8 * (1 - f)
            break
          case 'wander':
            g = this.turn[i] ? 1.15 * (f < 0.5 ? f : 1 - f) : f
            break
          case 'bounce':
            g = this.through[i] ? f : 0.3 * Math.sin(Math.PI * f)
            break
          case 'vesicle':
            g = ease.inOut(f)
            size *= 1 + 0.6 * Math.sin(Math.PI * f)
            glow = 0.85
            break
          default:
            g = ease.standard(f)
        }
        A.copy(st.out).lerp(st.inn, g)
        if (tr.wander > 0) {
          TAN.crossVectors(st.face, st.normal).normalize()
          A.addScaledVector(TAN, 0.055 * tr.wander * Math.sin(seed * 40 + f * 9) * Math.sin(Math.PI * f))
        }
        if (tr.sites !== 'anywhere') this.siteAct[s] = Math.max(this.siteAct[s], tr.passage === 'pumped' ? 1 - f : 1)
      } else if (ph === PHASE.inside) {
        const tIn = now - this.t0[i]
        const u = Math.min(1, this.insideU(i, tIn, tr))
        st.inside.atOffset(u, Math.sin(seed * 13), Math.cos(seed * 13), 0.4, A)
        glow = 0.95
        if (tr.fetalStay > 0) {
          // it stays on the baby's side, dimming only slowly
          glow *= tIn < tr.fetalStay ? 1 - 0.25 * (tIn / tr.fetalStay) : 0.75 * Math.max(0, 1 - (tIn - tr.fetalStay) / FADE_OUT)
          A.x += 0.004 * Math.sin(now * 1.3 + seed * 20)
          A.y += 0.004 * Math.sin(now * 1.1 + seed * 11)
        } else if (u > 0.9) size *= Math.max(0, (1 - u) / 0.1)
      } else if (ph === PHASE.back) {
        const f = Math.min(1, (now - this.t0[i]) / Math.max(0.01, this.dur[i]))
        A.set(this.p0[o], this.p0[o + 1], this.p0[o + 2]).lerp(st.out, f)
        if (tr.wander > 0) {
          TAN.crossVectors(st.face, st.normal).normalize()
          A.addScaledVector(TAN, 0.055 * tr.wander * Math.sin(seed * 31 + f * 9) * Math.sin(Math.PI * f))
        }
      } else if (ph === PHASE.pass) {
        const f = Math.min(1, Math.max(0, (now - this.t0[i]) / this.dur[i]))
        bez(this.p0, this.c1, this.c2, this.p3, o, f, A)
        size *= Math.min(1, Math.max(0, now - this.born[i]) / 0.35)
        glow = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4
      } else {
        // leaving with the mother's blood: out and up, fading
        const f = Math.min(1, (now - this.t0[i]) / LEAVE_TIME)
        A.set(this.p0[o], this.p0[o + 1], this.p0[o + 2]).addScaledVector(st.normal, 0.22 * ease.standard(f))
        A.y += 0.25 * f
        glow = 1 - f
      }
      if (dt > 0) {
        // the streak follows the last step; a jump (a new life) draws none
        const vx = (A.x - this.pos[o]) / dt, vy = (A.y - this.pos[o + 1]) / dt, vz = (A.z - this.pos[o + 2]) / dt
        const fresh = vx * vx + vy * vy + vz * vz > 16 || now - this.born[i] < 0.05
        this.vel[o] = fresh ? 0 : vx
        this.vel[o + 1] = fresh ? 0 : vy
        this.vel[o + 2] = fresh ? 0 : vz
      }
      this.arrived[i] =
        ph === PHASE.inside ? Math.min(1, (now - this.t0[i]) / 0.35) : ph === PHASE.back ? Math.max(0, 1 - (now - this.t0[i]) / 0.25) : 0
      this.pos[o] = A.x
      this.pos[o + 1] = A.y
      this.pos[o + 2] = A.z
      this.size[i] = size
      this.glow[i] = glow
    }
  }
}
