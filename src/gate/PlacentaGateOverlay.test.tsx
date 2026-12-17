// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GATE_FACTS } from '../content'
import { useApp } from '../core/store'
import { SUBSTANCE_INFO } from '../shared/substances'
import { GATE_SUBSTANCES } from '../shared/types'
import { GATE_TOUR_ID, buildGateTour } from './index'
import { PlacentaGateOverlay } from './PlacentaGateOverlay'
import { useGate } from './store'
import { gateView } from './view'
import { registerTour } from '../tours'

describe('PlacentaGateOverlay', () => {
  beforeEach(() => {
    useApp.getState().setLang('en')
    registerTour(buildGateTour(20))
    useApp.getState().startTour(GATE_TOUR_ID)
    useGate.getState().reset()
  })
  afterEach(() => {
    cleanup()
    useApp.getState().exitTour()
  })

  it('offers the six substances as named, keyboard-reachable controls', () => {
    render(<PlacentaGateOverlay />)
    const buttons = GATE_SUBSTANCES.map((id) => screen.getByRole('button', { name: SUBSTANCE_INFO[id].name.en.replace('-', '\u2011') }))
    expect(buttons).toHaveLength(6)
    for (const b of buttons) expect(b.getAttribute('aria-describedby')).toBe('gate-kbd-hint')
    expect(screen.getByText(/press Enter/)).toBeTruthy()
  })

  it('shows the content caption of the crossing substance, read from GATE_FACTS', () => {
    render(<PlacentaGateOverlay />)
    act(() => {
      useGate.getState().pick('alcohol')
      useGate.getState().drop(true)
    })
    expect(screen.getByText(GATE_FACTS.alcohol.caption.text.en)).toBeTruthy()
    // alcohol's row speaks about levels: the glyph is there, hidden from assistive tech
    expect(document.querySelector('.gate-levels')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows no level glyph where the table says nothing about levels', () => {
    render(<PlacentaGateOverlay />)
    act(() => {
      useGate.getState().pick('glucose')
      useGate.getState().drop(true)
    })
    expect(screen.getByText(GATE_FACTS.glucose.caption.text.en)).toBeTruthy()
    expect(document.querySelector('.gate-levels')).toBeNull()
  })

  it('switches language with the app', () => {
    render(<PlacentaGateOverlay />)
    act(() => {
      useGate.getState().pick('iron')
      useGate.getState().drop(true)
      useApp.getState().setLang('ru')
    })
    expect(screen.getByText(GATE_FACTS.iron.caption.text.ru)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Закрыть' })).toBeTruthy()
  })

  it('a keyboard activation picks the substance and sends it toward the villus', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    render(<PlacentaGateOverlay />)
    fireEvent.click(screen.getByRole('button', { name: 'Iron' }), { detail: 0 })
    expect(useGate.getState().state).toEqual({ kind: 'dragging', substance: 'iron' })
  })

  it('a pointer click (detail 1) alone never picks: the drag is the input', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    render(<PlacentaGateOverlay />)
    fireEvent.click(screen.getByRole('button', { name: 'Iron' }), { detail: 1 })
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
  })

  it('closing resets the gate and ends the tour', () => {
    render(<PlacentaGateOverlay />)
    act(() => {
      useGate.getState().pick('dha')
      useGate.getState().drop(true)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
    expect(useApp.getState().tour.id).toBeNull()
  })
})
