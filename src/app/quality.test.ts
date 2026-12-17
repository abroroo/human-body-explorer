import { describe, expect, it } from 'vitest'
import { createFrameMonitor, initialQuality, pinnedQuality } from './quality'

describe('quality', () => {
  it('starts from device hints', () => {
    expect(initialQuality(undefined)).toBe('high')
    expect(initialQuality({ deviceMemory: 8 })).toBe('high')
    expect(initialQuality({ deviceMemory: 2 })).toBe('low')
    expect(initialQuality({ connection: { saveData: true } })).toBe('low')
  })

  it('can be pinned from the address for QA', () => {
    expect(pinnedQuality('?quality=low')).toBe('low')
    expect(pinnedQuality('?quality=high&week=20')).toBe('high')
    expect(pinnedQuality('?quality=ultra')).toBeNull()
  })

  const feed = (m: (ms: number) => boolean, ms: number, seconds: number) => {
    let dropped = false
    for (let t = 0; t < seconds * 1000; t += ms) dropped = m(ms) || dropped
    return dropped
  }

  it('drops after sustained slow frames, not before', () => {
    const m = createFrameMonitor({ slowMs: 22, sustainS: 2, warmupS: 1 })
    expect(feed(m, 16.7, 5)).toBe(false)
    expect(feed(m, 30, 1)).toBe(false)
    expect(feed(m, 30, 2)).toBe(true)
  })

  it('ignores the warm-up, single hitches and tab switches', () => {
    const m = createFrameMonitor({ slowMs: 22, sustainS: 2, warmupS: 3 })
    expect(feed(m, 40, 2.9)).toBe(false)
    const m2 = createFrameMonitor({ slowMs: 22, sustainS: 2, warmupS: 0 })
    for (let i = 0; i < 600; i++) {
      expect(m2(i % 60 === 0 ? 45 : 16.7)).toBe(false)
      expect(m2(5000)).toBe(false)
    }
  })
})
