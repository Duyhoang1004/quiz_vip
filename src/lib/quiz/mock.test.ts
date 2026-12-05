import { describe, expect, it } from 'vitest'
import { gradeMock, initialMock, isAnswered, loadSavedMock, mockReducer, mockStorageKey, type MockAction } from './mock'
import type { QuizQuestion } from './session'

const q = (id: string, answers: string[], choose = answers.length): QuizQuestion => ({
  id,
  qhash: `h-${id}`,
  number: 1,
  examName: 'SU26_FE',
  choose,
  text: id,
  figureUrl: null,
  sourceUrl: null,
  options: ['A', 'B', 'C', 'D'].map((key) => ({ key, text: key })),
  answers,
})

const run = (questions: QuizQuestion[], actions: MockAction[]) => actions.reduce(mockReducer, initialMock(questions))

describe('mockReducer', () => {
  it('one-answer: picking replaces, picking again clears; nothing is graded yet', () => {
    let s = run([q('1', ['B'])], [{ type: 'pick', key: 'A' }, { type: 'pick', key: 'C' }])
    expect(s.picks['1']).toEqual(['C'])
    s = mockReducer(s, { type: 'pick', key: 'C' })
    expect(isAnswered(s, '1')).toBe(false)
  })
  it('multi-answer: capped at "choose", toggles', () => {
    const s = run([q('1', ['A', 'B'], 2)], [
      { type: 'pick', key: 'A' },
      { type: 'pick', key: 'B' },
      { type: 'pick', key: 'C' },
      { type: 'pick', key: 'A' },
    ])
    expect(s.picks['1']).toEqual(['B'])
  })
  it('flags toggle and navigation stays in range', () => {
    const s = run([q('1', ['A']), q('2', ['A'])], [{ type: 'flag' }, { type: 'next' }, { type: 'next' }, { type: 'flag' }, { type: 'flag' }])
    expect(s.flags).toEqual(['1'])
    expect(s.index).toBe(1)
  })
})

describe('gradeMock', () => {
  it('scores on 10, unanswered counts as wrong', () => {
    const s = run([q('1', ['A']), q('2', ['B']), q('3', ['C']), q('4', ['A', 'D'], 2)], [
      { type: 'pick', key: 'A' }, // 1 right
      { type: 'next' },
      { type: 'pick', key: 'A' }, // 2 wrong
      { type: 'next' }, // 3 skipped
      { type: 'next' },
      { type: 'pick', key: 'D' },
      { type: 'pick', key: 'A' }, // 4 right
    ])
    const g = gradeMock(s)
    expect(g).toMatchObject({ total: 4, answered: 3, correct: 2, score: 5 })
    expect(g.graded.map((x) => [x.question.id, x.answered, x.correct])).toEqual([
      ['1', true, true],
      ['2', true, false],
      ['3', false, false],
      ['4', true, true],
    ])
  })
})

describe('loadSavedMock', () => {
  const store = (value: string | null) => ({ getItem: (k: string) => (k === mockStorageKey('WDU203c') ? value : null) })
  it('restores a saved exam', () => {
    const saved = { sessionId: 's1', subject: 'WDU203c', startedAt: 1, state: initialMock([q('1', ['A'])]) }
    expect(loadSavedMock('WDU203c', store(JSON.stringify(saved)))?.sessionId).toBe('s1')
  })
  it('ignores missing or broken data', () => {
    expect(loadSavedMock('WDU203c', store(null))).toBeNull()
    expect(loadSavedMock('WDU203c', store('{not json'))).toBeNull()
    expect(loadSavedMock('WDU203c', store('{"sessionId":"x"}'))).toBeNull()
  })
})
