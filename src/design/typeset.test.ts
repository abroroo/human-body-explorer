import { describe, expect, it } from 'vitest'
import { typeset } from './typeset'

const N = '\u00a0'

describe('typeset', () => {
  it('keeps a number with what follows it, in both languages', () => {
    expect(typeset('Week 20 is here, 200 mg a day', 'en')).toBe(`Week 20${N}is here, 200${N}mg a day`)
    expect(typeset('20-я неделя', 'ru')).toBe(`20-я${N}неделя`)
    expect(typeset('the 20th week', 'en')).toBe('the 20th week')
  })

  it('binds Russian short words to the next word, even in a row', () => {
    expect(typeset('Только короткие импульсы. В масштабе 150 мс.', 'ru')).toBe(`Только короткие импульсы. В${N}масштабе 150${N}мс.`)
    expect(typeset('и в доме', 'ru')).toBe(`и${N}в${N}доме`)
    expect(typeset('путь до самого малыша', 'ru')).toBe(`путь до${N}самого малыша`)
  })

  it('keeps Russian particles and dashes with the word before', () => {
    expect(typeset('Это же просто', 'ru')).toBe(`Это${N}же просто`)
    expect(typeset('Плацента — не стена', 'ru')).toBe(`Плацента${N}— не${N}стена`)
  })

  it('leaves English words and the text itself alone', () => {
    const s = 'A journey: nine stops and an ending'
    expect(typeset(s, 'en')).toBe(s)
    expect(typeset('в доме', 'ru').replace(/\u00a0/g, ' ')).toBe('в доме')
  })
})
