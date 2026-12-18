import { describe, expect, it } from 'vitest'
import { nearestEdge } from './LabelOverlay'

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height, width })

describe('which edge a panel covers', () => {
  it('a phone sheet or bar covers the bottom, a header the top', () => {
    expect(nearestEdge(rect(8, 500, 374, 300), 390, 844)).toBe('bottom')
    expect(nearestEdge(rect(0, 0, 390, 70), 390, 844)).toBe('top')
  })

  it('a desktop bar centred at the bottom covers the bottom, not a side (the view stays centred)', () => {
    expect(nearestEdge(rect(440, 780, 560, 100), 1440, 900)).toBe('bottom')
  })

  it('a desktop side sheet covers its side, however short its content', () => {
    expect(nearestEdge(rect(1016, 76, 400, 380), 1440, 900)).toBe('right')
  })
})
