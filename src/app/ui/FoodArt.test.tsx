// @vitest-environment happy-dom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FOODS } from '../../content'
import { FOOD_IDS } from '../../shared/types'
import { FoodArt, hasFoodArt, mix } from './FoodArt'

describe('food illustrations', () => {
  it('draws every food of the content, never its emoji', () => {
    for (const id of FOOD_IDS) {
      expect(hasFoodArt(id), id).toBe(true)
      const { container, unmount } = render(<FoodArt id={id} />)
      expect(container.querySelector('svg')).not.toBeNull()
      expect(container.textContent).not.toContain(FOODS[id].emoji)
      unmount()
    }
  })

  it('keeps gradient ids unique when the same food is drawn twice', () => {
    const { container } = render(
      <>
        <FoodArt id="eggs" />
        <FoodArt id="eggs" />
      </>,
    )
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('mixes token colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#0f1724', '#0f1724', 0.3)).toBe('#0f1724')
  })
})
