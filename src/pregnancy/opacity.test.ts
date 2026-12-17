import { describe, expect, it } from 'vitest'
import { fetusOpacityMode } from './opacity'

describe('how the baby is drawn at an opacity', () => {
  it('is opaque when fully there', () => {
    expect(fetusOpacityMode(1, 1, 0.4)).toBe('opaque')
  })
  it('is glass when held translucent, and while fading between two partial opacities', () => {
    expect(fetusOpacityMode(0.4, 0.4, 0)).toBe('glass')
    expect(fetusOpacityMode(0.5, 0.6, 0.4)).toBe('glass')
    // opaque down to a partial x-ray: glass all the way
    expect(fetusOpacityMode(0.7, 0.4, 1)).toBe('glass')
  })
  it('dissolves only when appearing from nothing or vanishing to nothing', () => {
    expect(fetusOpacityMode(0.2, 0.4, 0)).toBe('dissolve')
    expect(fetusOpacityMode(0.2, 0, 0.4)).toBe('dissolve')
    expect(fetusOpacityMode(0.5, 1, 0)).toBe('dissolve')
  })
})
