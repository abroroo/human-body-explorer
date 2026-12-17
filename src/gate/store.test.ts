import { beforeEach, describe, expect, it } from 'vitest'
import { GATE_SUBSTANCES, type GateState, type GateSubstanceId } from '../shared/types'
import { GATE_IDLE, gateTransition, useGate } from './store'

const idle: GateState = GATE_IDLE
const dragging = (substance: GateSubstanceId): GateState => ({ kind: 'dragging', substance })
const crossing = (substance: GateSubstanceId): GateState => ({ kind: 'crossing', substance })

describe('gateTransition (pure)', () => {
  it('idle -> dragging on pick, for every gate substance', () => {
    for (const s of GATE_SUBSTANCES) expect(gateTransition(idle, { type: 'pick', substance: s })).toEqual(dragging(s))
  })

  it('dragging -> crossing on a drop on the villus, keeping the substance', () => {
    expect(gateTransition(dragging('iron'), { type: 'drop', onVillus: true })).toEqual(crossing('iron'))
  })

  it('dragging -> idle on a drop elsewhere', () => {
    expect(gateTransition(dragging('dha'), { type: 'drop', onVillus: false })).toEqual(idle)
  })

  it('crossing -> dragging on the next pick, of the same or another substance', () => {
    expect(gateTransition(crossing('glucose'), { type: 'pick', substance: 'alcohol' })).toEqual(dragging('alcohol'))
    expect(gateTransition(crossing('glucose'), { type: 'pick', substance: 'glucose' })).toEqual(dragging('glucose'))
  })

  it('any -> idle on reset', () => {
    for (const s of [idle, dragging('caffeine'), crossing('caffeine')]) expect(gateTransition(s, { type: 'reset' })).toEqual(idle)
  })

  describe('rejects every other event, returning the same state object', () => {
    const cases: [string, GateState, Parameters<typeof gateTransition>[1]][] = [
      ['drop on the villus with nothing held', idle, { type: 'drop', onVillus: true }],
      ['drop elsewhere with nothing held', idle, { type: 'drop', onVillus: false }],
      ['drop while already crossing', crossing('iron'), { type: 'drop', onVillus: true }],
      ['a second pick while one is held', dragging('iron'), { type: 'pick', substance: 'glucose' }],
      ['picking the held substance again', dragging('iron'), { type: 'pick', substance: 'iron' }],
      ['an id outside the gate (oxygen)', idle, { type: 'pick', substance: 'oxygen' as GateSubstanceId }],
      ['an unknown id', crossing('dha'), { type: 'pick', substance: 'water' as GateSubstanceId }],
      ['reset when already idle', idle, { type: 'reset' }],
    ]
    for (const [name, state, event] of cases) it(name, () => expect(gateTransition(state, event)).toBe(state))
  })
})

describe('useGate store', () => {
  beforeEach(() => useGate.getState().reset())

  it('walks a full drag and reports which events were accepted', () => {
    const g = useGate.getState()
    expect(g.drop(true)).toBe(false)
    expect(g.pick('aminoAcids')).toBe(true)
    expect(useGate.getState().state).toEqual(dragging('aminoAcids'))
    expect(g.pick('iron')).toBe(false)
    expect(useGate.getState().state).toEqual(dragging('aminoAcids'))
    expect(g.drop(true)).toBe(true)
    expect(useGate.getState().state).toEqual(crossing('aminoAcids'))
    expect(g.pick('caffeine')).toBe(true)
    expect(g.drop(false)).toBe(true)
    expect(useGate.getState().state).toEqual(idle)
  })

  it('does not notify subscribers for a rejected event', () => {
    let calls = 0
    const off = useGate.subscribe(() => calls++)
    useGate.getState().drop(true)
    useGate.getState().reset()
    expect(calls).toBe(0)
    useGate.getState().pick('glucose')
    expect(calls).toBe(1)
    off()
  })

  it('a new drop of the same substance is a new state object, so the scene can replay it', () => {
    const g = useGate.getState()
    g.pick('glucose')
    g.drop(true)
    const first = useGate.getState().state
    g.pick('glucose')
    g.drop(true)
    const second = useGate.getState().state
    expect(second).toEqual(first)
    expect(second).not.toBe(first)
  })
})
