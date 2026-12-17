import { describe, expect, it } from 'vitest'
import { fetusMeshes } from './client'

describe('fetus meshes without a Worker', () => {
  it('builds the template and the stages on the page itself, nearest stage first', async () => {
    expect(typeof Worker).toBe('undefined')
    const m = fetusMeshes('low', 21)
    const until = async (ok: () => boolean, ms: number) => {
      const t0 = Date.now()
      while (!ok() && Date.now() - t0 < ms) await new Promise((r) => setTimeout(r, 20))
    }
    await until(() => !!m.template, 20000)
    expect(m.error).toBeNull()
    expect(m.template!.positions.length).toBeGreaterThan(1000)
    await until(() => !!m.stages[20], 20000)
    const st = m.stages[20]!
    expect(st.positions.length).toBe(m.template!.positions.length)
    expect(st.ao.length).toBe(m.template!.positions.length / 3)
    // the same object comes back for the same tier
    expect(fetusMeshes('low', 8)).toBe(m)
  }, 60000)
})
