// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CUE_IDS, HAPTIC_IDS } from '../shared/types'
import Showcase from './Showcase'
import { COLOR, EASE } from './tokens'

describe('design showcase', () => {
  afterEach(cleanup)

  it('shows every token, curve, cue and pattern', () => {
    const { container } = render(<Showcase />)
    const codes = [...container.querySelectorAll('code')].map((c) => c.textContent)
    for (const name of Object.keys(COLOR)) expect(codes).toContain(name)
    for (const name of Object.keys(EASE)) expect(codes).toContain(name)
    for (const id of CUE_IDS) expect(codes).toContain(id)
    for (const id of HAPTIC_IDS) expect(codes).toContain(id)
    expect(container.querySelector('[role="slider"]')).not.toBeNull()
  })

  it('switches the specimen language without touching the app language', () => {
    render(<Showcase />)
    fireEvent.click(screen.getByRole('button', { name: 'RU' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Цвет' })).toBeTruthy()
    expect(document.querySelector('.feel-showcase')?.getAttribute('lang')).toBe('ru')
  })

  it('previews the low-quality path on its own root only', () => {
    const { container } = render(<Showcase />)
    const root = container.querySelector('.feel-showcase')!
    expect(root.getAttribute('data-quality')).toBe('high')
    fireEvent.click(container.querySelector('.feel-link')!)
    expect(root.getAttribute('data-quality')).toBe('low')
    expect(document.documentElement.getAttribute('data-quality')).toBeNull()
  })
})
