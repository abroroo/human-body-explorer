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

  it('offers each substance to keyboard and assistive tech as one named send button', () => {
    render(<PlacentaGateOverlay />)
    const buttons = GATE_SUBSTANCES.map((id) => screen.getByRole('button', { name: SUBSTANCE_INFO[id].name.en }))
    expect(buttons).toHaveLength(6)
    for (const b of buttons) {
      expect(b.getAttribute('aria-describedby')).toBe('gate-send-hint')
      // the visible, draggable substance next to it is hidden from assistive tech (no duplicates)
      expect(b.nextElementSibling?.getAttribute('aria-hidden')).toBe('true')
    }
    expect(screen.getByText(/Sends it to the villus/)).toBeTruthy()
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

  it('activating a send button (Enter, Space, a screen reader double-tap) sends the substance flying', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    render(<PlacentaGateOverlay />)
    // a screen reader's activation can arrive with detail 1, like a click: it still sends
    fireEvent.click(screen.getByRole('button', { name: 'Iron' }), { detail: 1 })
    expect(useGate.getState().state).toEqual({ kind: 'dragging', substance: 'iron' })
  })

  it('a sighted tap on the substance itself only shows where to drag: the drag is the input', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    gateView.nudge = -1
    render(<PlacentaGateOverlay />)
    const chip = document.querySelector('[data-substance="iron"]')!
    fireEvent.pointerDown(chip, { pointerId: 1, clientX: 50, clientY: 700, button: 0, pointerType: 'touch' })
    fireEvent.pointerUp(chip, { pointerId: 1, clientX: 51, clientY: 700, button: 0, pointerType: 'touch' })
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
    expect(gateView.nudge).toBeGreaterThan(0)
  })

  it('a sighted drag picks the substance once it moves past the slop', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    render(<PlacentaGateOverlay />)
    const chip = document.querySelector('[data-substance="glucose"]')!
    fireEvent.pointerDown(chip, { pointerId: 2, clientX: 60, clientY: 700, button: 0, pointerType: 'touch' })
    fireEvent.pointerMove(chip, { pointerId: 2, clientX: 62, clientY: 698 })
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
    fireEvent.pointerMove(chip, { pointerId: 2, clientX: 120, clientY: 500 })
    expect(useGate.getState().state).toEqual({ kind: 'dragging', substance: 'glucose' })
    // let go far from the villus: back to idle, nothing crossed
    fireEvent.pointerUp(chip, { pointerId: 2, clientX: 380, clientY: 780 })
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

  it('owns the one close button: a real button, named, in the tab order, closing the gate', () => {
    render(<PlacentaGateOverlay />)
    const close = screen.getAllByRole('button', { name: 'Close' })
    expect(close).toHaveLength(1)
    expect(close[0].tagName).toBe('BUTTON')
    expect(close[0].tabIndex).toBe(0)
    close[0].focus()
    expect(document.activeElement).toBe(close[0])
  })

  it('Escape closes the gate, but only cancels a drag in progress', () => {
    gateView.target = { ok: true, cx: 200, cy: 200, rx: 60, ry: 140 }
    render(<PlacentaGateOverlay />)
    const chip = document.querySelector('[data-substance="glucose"]')!
    fireEvent.pointerDown(chip, { pointerId: 3, clientX: 60, clientY: 700, button: 0, pointerType: 'touch' })
    fireEvent.pointerMove(chip, { pointerId: 3, clientX: 140, clientY: 500 })
    expect(useGate.getState().state.kind).toBe('dragging')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useGate.getState().state.kind).toBe('idle')
    expect(useApp.getState().tour.id).toBe(GATE_TOUR_ID)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useApp.getState().tour.id).toBeNull()
  })
})
