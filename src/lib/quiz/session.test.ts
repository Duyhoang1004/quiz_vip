import { describe, expect, it } from 'vitest'
import { seededRandom } from './random'
import {
  initialPractice,
  label,
  pickSource,
  practiceReducer,
  practiceSummary,
  prepare,
  restartQuestions,
  sessionStats,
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

describe('restarting in the same session', () => {
  const list = () => [q('1', ['A']), q('2', ['B']), q('3', ['C'])]
  // Round 1: 1 right, 2 wrong, 3 right
  const round1 = () =>
    run(list(), [{ type: 'pick', key: 'A' }, { type: 'next' }, { type: 'pick', key: 'A' }, { type: 'next' }, { type: 'pick', key: 'C' }])

  it('starts the next round from the first question and keeps the old round', () => {
    const s0 = round1()
    const s = practiceReducer(s0, { type: 'restart', questions: restartQuestions(s0, 'all', false), elapsedMs: 90_000 })
    expect(s).toMatchObject({ round: 2, index: 0, results: {}, picks: {}, roundStartMs: 90_000 })
    expect(s.questions.map((x) => x.id)).toEqual(['1', '2', '3'])
    expect(s.rounds).toEqual([{ round: 1, total: 3, answered: 3, correct: 2, seconds: 90 }])
  })

  it('can keep only the questions last answered wrong, shuffled or not', () => {
    const s0 = round1()
    expect(restartQuestions(s0, 'wrong', false).map((x) => x.id)).toEqual(['2'])
    const all = restartQuestions(s0, 'all', true, seededRandom(3)).map((x) => x.id)
    expect([...all].sort()).toEqual(['1', '2', '3'])
  })

  it('a round with no answers is only reordered, not counted', () => {
    const s0 = run(list(), [])
    const s = practiceReducer(s0, { type: 'restart', questions: [...list()].reverse(), elapsedMs: 5_000 })
    expect(s.round).toBe(1)
    expect(s.rounds).toEqual([])
    expect(s.questions[0].id).toBe('3')
    expect(practiceReducer(s, { type: 'restart', questions: [], elapsedMs: 0 })).toBe(s)
  })

  it('session stats add up every round; the last answer of a question counts', () => {
    let s = round1()
    s = practiceReducer(s, { type: 'restart', questions: restartQuestions(s, 'wrong', false), elapsedMs: 60_000 })
    s = practiceReducer(s, { type: 'pick', key: 'A' }) // question 2 wrong again
    s = practiceReducer(s, { type: 'restart', questions: restartQuestions(s, 'wrong', false), elapsedMs: 80_000 })
    s = practiceReducer(s, { type: 'pick', key: 'B' }) // and finally right
    const st = sessionStats(s, 95_000)
    expect(st.rounds.map((r) => [r.round, r.answered, r.correct, r.seconds])).toEqual([
      [1, 3, 2, 60],
      [2, 1, 0, 20],
      [3, 1, 1, 15],
    ])
    expect(st).toMatchObject({ attempts: 5, accuracy: 60, mastered: 3, wrongNow: 0, unique: 3, streak: 1, bestStreak: 1 })
    expect(st.hard.map((h) => [h.question.id, h.misses])).toEqual([['2', 2]])
  })

  it('tracks the best run of right answers', () => {
    const s = run(list(), [{ type: 'pick', key: 'A' }, { type: 'next' }, { type: 'pick', key: 'B' }, { type: 'next' }, { type: 'pick', key: 'A' }])
    expect(sessionStats(s, 0)).toMatchObject({ streak: 0, bestStreak: 2, accuracy: 67 })
    expect(practiceSummary(s).accuracy).toBe(67)
  })
})
