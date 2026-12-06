// Practice session as pure data: which questions, what the learner picked, what was checked.
import type { AnswerCheck, Explanation } from './explain'
import { isCorrect } from './grading'
import { sample, shuffle } from './random'

export type QuizOption = { key: string; text: string }

export type QuizQuestion = {
  id: string
  qhash: string
  number: number
  examName: string
  choose: number
  text: string
  figureUrl: string | null
  sourceUrl: string | null
  /** In display order. `key` is the original letter, used for grading. */
  options: QuizOption[]
  answers: string[]
  /** Why each option is right or wrong + a course quote; only when it agrees with `answers` */
  explanation?: Explanation | null
  /** How the answer was checked against the course material */
  check?: AnswerCheck | null
  /** Note an admin wrote for the question */
  adminNote?: string | null
}

export type Source = 'bank' | 'wrong' | 'new' | 'exam'

export type QuestionStat = { qhash: string; last_correct: boolean | null }

/** Questions for a source: the whole bank, the ones last answered wrong, or never answered. */
export function pickSource<Q extends { qhash: string }>(questions: Q[], stats: QuestionStat[], source: Source): Q[] {
  if (source === 'bank' || source === 'exam') return questions
  const last = new Map(stats.map((s) => [s.qhash, s.last_correct]))
  if (source === 'wrong') return questions.filter((q) => last.get(q.qhash) === false)
  return questions.filter((q) => !last.has(q.qhash))
}

export type PrepareOptions = {
  /** 0 = all */
  count: number
  shuffleQuestions: boolean
  shuffleOptions: boolean
  random?: () => number
}

export function prepare(questions: QuizQuestion[], o: PrepareOptions): QuizQuestion[] {
  const random = o.random ?? Math.random
  let list = o.shuffleQuestions ? shuffle(questions, random) : [...questions]
  if (o.count > 0) list = o.shuffleQuestions ? list.slice(0, o.count) : sample(list, o.count, random).sort(byOrder(list))
  return o.shuffleOptions ? list.map((q) => ({ ...q, options: shuffle(q.options, random) })) : list
}

const byOrder = (list: QuizQuestion[]) => {
  const order = new Map(list.map((q, i) => [q.id, i]))
  return (a: QuizQuestion, b: QuizQuestion) => order.get(a.id)! - order.get(b.id)!
}

/** Letter shown for the option at a position (A, B, C...) - independent of the original key. */
export const label = (position: number) => String.fromCharCode(65 + position)

// ------------------------------------------------------------------ reducer

export type Result = { chosen: string[]; correct: boolean }

export type PracticeState = {
  questions: QuizQuestion[]
  index: number
  /** Current picks of not-yet-checked questions */
  picks: Record<string, string[]>
  /** Checked questions */
  results: Record<string, Result>
}

export type PracticeAction =
  | { type: 'pick'; key: string }
  | { type: 'check' }
  | { type: 'goto'; index: number }
  | { type: 'next' }
  | { type: 'prev' }

export const initialPractice = (questions: QuizQuestion[]): PracticeState => ({
  questions,
  index: 0,
  picks: {},
  results: {},
})

export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  const q = state.questions[state.index]
  switch (action.type) {
    case 'pick': {
      if (!q || state.results[q.id] || !q.options.some((o) => o.key === action.key)) return state
      const current = state.picks[q.id] ?? []
      let next: string[]
      if (q.choose === 1) next = [action.key]
      else if (current.includes(action.key)) next = current.filter((k) => k !== action.key)
      else if (current.length < q.choose) next = [...current, action.key]
      else return state // already picked as many as allowed
      const picked = { ...state, picks: { ...state.picks, [q.id]: next } }
      // One-answer questions are checked on the first pick
      return q.choose === 1 ? practiceReducer(picked, { type: 'check' }) : picked
    }
    case 'check': {
      if (!q || state.results[q.id]) return state
      const chosen = state.picks[q.id] ?? []
      if (chosen.length === 0) return state
      const { [q.id]: _done, ...picks } = state.picks
      return { ...state, picks, results: { ...state.results, [q.id]: { chosen, correct: isCorrect(q.answers, chosen) } } }
    }
    case 'goto':
      return action.index >= 0 && action.index < state.questions.length ? { ...state, index: action.index } : state
    case 'next':
      return practiceReducer(state, { type: 'goto', index: state.index + 1 })
    case 'prev':
      return practiceReducer(state, { type: 'goto', index: state.index - 1 })
  }
}

export function practiceSummary(state: PracticeState) {
  const done = state.questions.filter((q) => state.results[q.id])
  const correct = done.filter((q) => state.results[q.id].correct).length
  return {
    total: state.questions.length,
    answered: done.length,
    correct,
    wrong: done.length - correct,
    finished: done.length === state.questions.length,
    wrongQuestions: done.filter((q) => !state.results[q.id].correct),
  }
}
