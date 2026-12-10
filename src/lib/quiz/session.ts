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

/** One round ("lượt") of a practice session: the list was worked through once (or partly). */
export type RoundStat = { round: number; total: number; answered: number; correct: number; seconds: number }

export type PracticeState = {
  /** Questions of the current round */
  questions: QuizQuestion[]
  index: number
  /** Current picks of not-yet-checked questions */
  picks: Record<string, string[]>
  /** Questions checked in the current round */
  results: Record<string, Result>
  /** Current round, from 1; "restart" starts the next one in the same session */
  round: number
  /** Study time (stopwatch ms) when the current round started */
  roundStartMs: number
  /** Earlier rounds that had at least one answer */
  rounds: RoundStat[]
  /** Every question of the session (a restart may keep only some of them) */
  all: QuizQuestion[]
  /** Last result of each question, across rounds */
  latest: Record<string, Result>
  /** How many times each question was answered wrong in this session */
  misses: Record<string, number>
  /** Answers checked in the whole session, and how many were right */
  attempts: number
  attemptsCorrect: number
  /** Right answers in a row (any wrong answer resets it) */
  streak: number
  bestStreak: number
}

export type PracticeAction =
  | { type: 'pick'; key: string }
  | { type: 'check' }
  | { type: 'goto'; index: number }
  | { type: 'next' }
  | { type: 'prev' }
  /** Start the next round with these questions (from `restartQuestions`); `elapsedMs` = study time now */
  | { type: 'restart'; questions: QuizQuestion[]; elapsedMs: number }

export const initialPractice = (questions: QuizQuestion[]): PracticeState => ({
  questions,
  index: 0,
  picks: {},
  results: {},
  round: 1,
  roundStartMs: 0,
  rounds: [],
  all: questions,
  latest: {},
  misses: {},
  attempts: 0,
  attemptsCorrect: 0,
  streak: 0,
  bestStreak: 0,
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
      const result = { chosen, correct: isCorrect(q.answers, chosen) }
      const streak = result.correct ? state.streak + 1 : 0
      return {
        ...state,
        picks,
        results: { ...state.results, [q.id]: result },
        latest: { ...state.latest, [q.id]: result },
        misses: result.correct ? state.misses : { ...state.misses, [q.id]: (state.misses[q.id] ?? 0) + 1 },
        attempts: state.attempts + 1,
        attemptsCorrect: state.attemptsCorrect + (result.correct ? 1 : 0),
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
      }
    }
    case 'goto':
      return action.index >= 0 && action.index < state.questions.length ? { ...state, index: action.index } : state
    case 'next':
      return practiceReducer(state, { type: 'goto', index: state.index + 1 })
    case 'prev':
      return practiceReducer(state, { type: 'goto', index: state.index - 1 })
    case 'restart': {
      if (action.questions.length === 0) return state
      const current = roundStat(state, action.elapsedMs)
      // A round nobody answered in is just reordered, not counted
      return {
        ...state,
        questions: action.questions,
        index: 0,
        picks: {},
        results: {},
        round: current ? state.round + 1 : state.round,
        roundStartMs: current ? action.elapsedMs : state.roundStartMs,
        rounds: current ? [...state.rounds, current] : state.rounds,
      }
    }
  }
}

/** The current round as a RoundStat, or null when nothing was answered in it yet. */
function roundStat(state: PracticeState, elapsedMs: number): RoundStat | null {
  const s = practiceSummary(state)
  if (s.answered === 0) return null
  const seconds = Math.max(0, Math.round((elapsedMs - state.roundStartMs) / 1000))
  return { round: state.round, total: s.total, answered: s.answered, correct: s.correct, seconds }
}

/** Questions for the next round: all of the session's, or only those whose last answer was wrong. */
export function restartQuestions(
  state: PracticeState,
  which: 'all' | 'wrong',
  shuffleOrder: boolean,
  random: () => number = Math.random,
): QuizQuestion[] {
  const list = which === 'all' ? state.all : state.all.filter((q) => state.latest[q.id]?.correct === false)
  return shuffleOrder ? shuffle(list, random) : list
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

/** Numbers for the whole session (every round), for the stats panel and the summary. */
export function sessionStats(state: PracticeState, elapsedMs: number) {
  const current = roundStat(state, elapsedMs)
  const latest = Object.values(state.latest)
  return {
    /** Every round with answers, the current one last */
    rounds: current ? [...state.rounds, current] : state.rounds,
    attempts: state.attempts,
    accuracy: percent(state.attemptsCorrect, state.attempts),
    /** Questions whose last answer was right / wrong */
    mastered: latest.filter((r) => r.correct).length,
    wrongNow: latest.filter((r) => !r.correct).length,
    unique: state.all.length,
    streak: state.streak,
    bestStreak: state.bestStreak,
    /** Answered wrong at least twice in this session, most-missed first */
    hard: state.all
      .filter((q) => (state.misses[q.id] ?? 0) >= 2)
      .sort((a, b) => state.misses[b.id] - state.misses[a.id])
      .map((q) => ({ question: q, misses: state.misses[q.id] })),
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
    accuracy: percent(correct, done.length),
    finished: done.length === state.questions.length,
    wrongQuestions: done.filter((q) => !state.results[q.id].correct),
  }
}
