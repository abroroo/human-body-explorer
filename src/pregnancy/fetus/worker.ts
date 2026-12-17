/**
 * Builds the baby's shared mesh and its stages off the main thread (a few hundred ms of maths).
 * In: { quality, order }. Out: one 'template' message, then one 'stage' message per key week in
 * the requested order (the stages the scene needs now come first). Arrays are transferred.
 */
import type { KeyWeek } from '../../shared/types'
import { buildStage, buildTemplate, type MeshQuality } from './mesher'

/** the worker's global scope, typed narrowly (the project compiles with the DOM lib) */
const ctx = self as unknown as { postMessage(msg: unknown, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null }

ctx.onmessage = (e: MessageEvent) => {
  const { quality, order } = e.data as { quality: MeshQuality; order: KeyWeek[] }
  try {
    const tpl = buildTemplate(quality)
    // the stages need the template positions after they are transferred away
    const own = { ...tpl, positions: tpl.positions.slice(), index: tpl.index.slice() }
    ctx.postMessage({ type: 'template', template: tpl }, [tpl.positions.buffer, tpl.index.buffer, tpl.motion.buffer, tpl.thin.buffer])
    for (const w of order) {
      const m = buildStage(own, w)
      ctx.postMessage({ type: 'stage', quality, stage: m }, [m.positions.buffer, m.normals.buffer, m.eyes.buffer, m.ao.buffer])
    }
  } catch (err) {
    ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
