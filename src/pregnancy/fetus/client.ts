/**
 * Asks the worker for the baby's meshes once per quality tier and keeps them (a memo of a pure
 * function of the stage table and the tier, listed in the PR's caches). The renderer polls
 * fetusMeshes() each frame; nothing here is app state.
 */
import { KEY_WEEKS, type KeyWeek } from '../../shared/types'
import { buildStage, buildTemplate, type FetusStageMesh, type FetusTemplate, type MeshQuality } from './mesher'

export interface FetusMeshes {
  template: FetusTemplate | null
  stages: Partial<Record<KeyWeek, FetusStageMesh>>
  error: string | null
}

const cache: Partial<Record<MeshQuality, FetusMeshes>> = {}

/** Key weeks ordered by distance from `week`, so the stages on screen arrive first. */
function order(week: number): KeyWeek[] {
  return [...KEY_WEEKS].sort((a, b) => Math.abs(a - week) - Math.abs(b - week))
}

/** Builds on the main thread in small slices (no Worker available). */
function buildInSlices(entry: FetusMeshes, quality: MeshQuality, weeks: KeyWeek[]) {
  const tick = (fn: () => void) => setTimeout(fn, 0)
  tick(() => {
    try {
      const tpl = buildTemplate(quality)
      entry.template = tpl
      const next = (i: number) => {
        if (i >= weeks.length) return
        entry.stages[weeks[i]] = buildStage(tpl, weeks[i])
        tick(() => next(i + 1))
      }
      tick(() => next(0))
    } catch (e) {
      entry.error = e instanceof Error ? e.message : String(e)
    }
  })
}

/** The meshes for a tier (possibly still arriving); starts building them the first time. */
export function fetusMeshes(quality: MeshQuality, week: number): FetusMeshes {
  const hit = cache[quality]
  if (hit) return hit
  const entry: FetusMeshes = { template: null, stages: {}, error: null }
  cache[quality] = entry
  const weeks = order(week)
  let worker: Worker | null = null
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  } catch {
    worker = null
  }
  if (!worker) {
    buildInSlices(entry, quality, weeks)
    return entry
  }
  worker.onmessage = (e: MessageEvent) => {
    const msg = e.data as { type: 'template'; template: FetusTemplate } | { type: 'stage'; stage: FetusStageMesh } | { type: 'error'; message: string }
    if (msg.type === 'template') entry.template = msg.template
    else if (msg.type === 'stage') {
      entry.stages[msg.stage.week] = msg.stage
      if (Object.keys(entry.stages).length === KEY_WEEKS.length) worker?.terminate()
    } else {
      entry.error = msg.message
      worker?.terminate()
    }
  }
  worker.onerror = () => {
    // a worker that cannot start (strict hosts): build here instead
    worker?.terminate()
    if (!entry.template) buildInSlices(entry, quality, weeks)
  }
  worker.postMessage({ quality, order: weeks })
  return entry
}
