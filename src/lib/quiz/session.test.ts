import { describe, expect, it } from 'vitest'
import { seededRandom } from './random'
import {
  initialPractice,
  label,
  pickSource,
  practiceReducer,
  practiceSummary,
  prepare,
  type PracticeAction,
  type QuizQuestion,
} from './session'

const q = (id: string, answers: string[], choose = answers.length): QuizQuestion => ({
  id,
  qhash: `h-${id}`,
  number: Number(id.replace(/\D/g, '')) || 1,
  examName: 'SU26_FE',
  choose,
  text: `Question ${id}`,
  figureUrl: null,
  sourceUrl: null,
  options: ['A', 'B', 'C', 'D'].map((key) => ({ key, text: `opt ${key}` })),
  answers,
})

const run = (questions: QuizQuestion[], actions: PracticeAction[]) =>
  actions.reduce(practiceReducer, initialPractice(questions))

describe('pickSource', () => {
  const qs = [q('1', ['A']), q('2', ['B']), q('3', ['C'])]
  const stats = [
    { qhash: 'h-1', last_correct: false },
    { qhash: 'h-2', last_correct: true },
  ]
  it('bank and exam keep everything', () => {
    expect(pickSource(qs, stats, 'bank')).toHaveLength(3)
    expect(pickSource(qs, stats, 'exam')).toHaveLength(3)
  })
  it('wrong = last answer was wrong', () => {
    expect(pickSource(qs, stats, 'wrong').map((x) => x.id)).toEqual(['1'])
  })
  it('new = never answered', () => {
    expect(pickSource(qs, stats, 'new').map((x) => x.id)).toEqual(['3'])
  })
})

describe('prepare', () => {
  const qs = Array.from({ length: 30 }, (_, i) => q(String(i + 1), ['A']))
  it('limits the count; without shuffling keeps the original order', () => {
    const picked = prepare(qs, { count: 10, shuffleQuestions: false, shuffleOptions: false, random: seededRandom(3) })
    expect(picked).toHaveLength(10)
    const numbers = picked.map((x) => x.number)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
  })
  it('count 0 means all', () => {
    expect(prepare(qs, { count: 0, shuffleQuestions: true, shuffleOptions: false })).toHaveLength(30)
  })
  it('shuffling options keeps the original keys for grading', () => {
    const [first] = prepare([q('1', ['C'])], { count: 0, shuffleQuestions: false, shuffleOptions: true, random: seededRandom(9) })
    expect(first.options.map((o) => o.key).sort()).toEqual(['A', 'B', 'C', 'D'])
    expect(first.answers).toEqual(['C'])
  })
  it('labels follow display position', () => {
    expect([0, 1, 2, 5].map(label)).toEqual(['A', 'B', 'C', 'F'])
  })
})

describe('practiceReducer', () => {
  it('one-answer questions are checked on the first pick and then locked', () => {
    const s = run([q('1', ['B'])], [{ type: 'pick', key: 'A' }, { type: 'pick', key: 'B' }])
    expect(s.results['1']).toEqual({ chosen: ['A'], correct: false })
  })
  it('multi-answer questions wait for "check" and cap the picks', () => {
    let s = run([q('1', ['A', 'C'], 2)], [
      { type: 'pick', key: 'A' },
      { type: 'pick', key: 'B' },
      { type: 'pick', key: 'D' }, // ignored: already 2 picked
    ])
    expect(s.picks['1']).toEqual(['A', 'B'])
    expect(s.results['1']).toBeUndefined()
    s = [{ type: 'pick', key: 'B' } as const, { type: 'pick', key: 'C' } as const, { type: 'check' } as const].reduce(practiceReducer, s)
    expect(s.results['1']).toEqual({ chosen: ['A', 'C'], correct: true })
  })
  it('check needs at least one pick; unknown keys are ignored', () => {
    const s = run([q('1', ['A', 'B'], 2)], [{ type: 'check' }, { type: 'pick', key: 'Z' }])
    expect(s.results).toEqual({})
    expect(s.picks).toEqual({})
  })
  it('navigation stays inside the list', () => {
    const s = run([q('1', ['A']), q('2', ['A'])], [{ type: 'prev' }, { type: 'next' }, { type: 'next' }])
    expect(s.index).toBe(1)
  })
  it('summary counts right and wrong', () => {
    const s = run([q('1', ['A']), q('2', ['B']), q('3', ['C'])], [
      { type: 'pick', key: 'A' },
      { type: 'next' },
      { type: 'pick', key: 'A' },
    ])
    expect(practiceSummary(s)).toMatchObject({ total: 3, answered: 2, correct: 1, wrong: 1, finished: false })
    expect(practiceSummary(s).wrongQuestions.map((x) => x.id)).toEqual(['2'])
  })
})
