import { describe, expect, it } from 'vitest'
import { particleTier } from './tier'

describe('render tier', () => {
  it('halves particles on low quality, and makes them fewer and slower with reduced motion', () => {
    expect(particleTier(200, 0.5, { quality: 'high', reducedMotion: false })).toEqual({ count: 200, speed: 0.5 })
    expect(particleTier(200, 0.5, { quality: 'low', reducedMotion: false })).toEqual({ count: 100, speed: 0.5 })
    const calm = particleTier(200, 0.5, { quality: 'high', reducedMotion: true })
    expect(calm.count).toBeLessThan(200)
    expect(calm.speed).toBeLessThan(0.5)
    expect(particleTier(1, 0.5, { quality: 'low', reducedMotion: true }).count).toBe(1)
  })
})
