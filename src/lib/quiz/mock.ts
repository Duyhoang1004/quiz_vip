// Mock exam as pure data: answers stay hidden until the whole exam is submitted.
import { isCorrect, scoreOutOf10 } from './grading'
import type { QuizQuestion } from './session'

export const MOCK_SIZE = 50
export const MOCK_LIMIT_MS = 60 * 60 * 1000
export const MOCK_WARN_MS = 5 * 60 * 1000

export type MockState = {
  questions: QuizQuestion[]
  index: number
  picks: Record<string, string[]>
  flags: string[]
}

export type MockAction =
  | { type: 'pick'; key: string }
  | { type: 'flag' }
  | { type: 'goto'; index: number }
  | { type: 'next' }
  | { type: 'prev' }

export const initialMock = (questions: QuizQuestion[]): MockState => ({ questions, index: 0, picks: {}, flags: [] })

export function mockReducer(state: MockState, action: MockAction): MockState {
  const q = state.questions[state.index]
  switch (action.type) {
    case 'pick': {
      if (!q || !q.options.some((o) => o.key === action.key)) return state
      const current = state.picks[q.id] ?? []
      let next: string[]
      if (current.includes(action.key)) next = current.filter((k) => k !== action.key) // tap again to clear
      else if (q.choose === 1) next = [action.key]
      else if (current.length < q.choose) next = [...current, action.key]
      else return state
      return { ...state, picks: { ...state.picks, [q.id]: next } }
    }
    case 'flag': {
      if (!q) return state
      const flags = state.flags.includes(q.id) ? state.flags.filter((id) => id !== q.id) : [...state.flags, q.id]
      return { ...state, flags }
    }
    case 'goto':
      return action.index >= 0 && action.index < state.questions.length ? { ...state, index: action.index } : state
    case 'next':
      return mockReducer(state, { type: 'goto', index: state.index + 1 })
    case 'prev':
      return mockReducer(state, { type: 'goto', index: state.index - 1 })
  }
}

export const isAnswered = (state: MockState, id: string) => (state.picks[id]?.length ?? 0) > 0

/** Grade the whole exam. Unanswered questions count as wrong in the score. */
export function gradeMock(state: MockState) {
  const graded = state.questions.map((q) => {
    const chosen = state.picks[q.id] ?? []
    return { question: q, chosen, answered: chosen.length > 0, correct: isCorrect(q.answers, chosen), flagged: state.flags.includes(q.id) }
  })
  const correct = graded.filter((g) => g.correct).length
  return {
    graded,
    total: graded.length,
    answered: graded.filter((g) => g.answered).length,
    correct,
    score: scoreOutOf10(correct, graded.length),
  }
}

// ------------------------------------------------------------------ saved in the browser

/** An unfinished mock exam, kept in localStorage so a reload does not lose it. */
export type SavedMock = { sessionId: string; subject: string; startedAt: number; state: MockState }

export const mockStorageKey = (subject: string) => `qb-mock-${subject}`

export function loadSavedMock(subject: string, storage: Pick<Storage, 'getItem'> = localStorage): SavedMock | null {
  try {
    const raw = storage.getItem(mockStorageKey(subject))
    if (!raw) return null
    const saved = JSON.parse(raw) as SavedMock
    return saved?.sessionId && Array.isArray(saved.state?.questions) ? saved : null
  } catch {
    return null
  }
}
