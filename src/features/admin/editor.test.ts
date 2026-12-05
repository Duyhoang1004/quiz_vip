import { describe, expect, it } from 'vitest'
import { addOption, nextFreeKey, removeOption, toggleCorrect, verifyProblems, type EditOption } from './editor'

const opts = (keys: string, correct = ''): EditOption[] =>
  keys.split('').map((key) => ({ key, text: `opt ${key}`, is_correct: correct.includes(key) }))

describe('option editing', () => {
  it('adds the first free letter, up to F', () => {
    expect(nextFreeKey(opts('ABD'))).toBe('C')
    expect(addOption(opts('AB')).map((o) => o.key)).toEqual(['A', 'B', 'C'])
    expect(addOption(opts('ABCDEF'))).toHaveLength(6)
  })
  it('keeps at least two options', () => {
    expect(removeOption(opts('ABC'), 'B').map((o) => o.key)).toEqual(['A', 'C'])
    expect(removeOption(opts('AB'), 'A')).toHaveLength(2)
  })
  it('one-answer questions behave like radio buttons', () => {
    const once = toggleCorrect(opts('ABCD', 'A'), 'C', 1)
    expect(once.filter((o) => o.is_correct).map((o) => o.key)).toEqual(['C'])
  })
  it('multi-answer questions toggle independently', () => {
    const twice = toggleCorrect(toggleCorrect(opts('ABCD'), 'A', 2), 'C', 2)
    expect(twice.filter((o) => o.is_correct).map((o) => o.key)).toEqual(['A', 'C'])
  })
  it('lists what blocks verification', () => {
    expect(verifyProblems('Q', 1, opts('ABCD', 'B'))).toEqual([])
    expect(verifyProblems(' ', 2, opts('AB', 'A')).join(' ')).toMatch(/trống.*2 đáp án đúng/)
  })
})
