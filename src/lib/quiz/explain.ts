// Explanations written by the OCR tool (verify_answers.py): why each option is right or wrong,
// a verbatim course quote, and how the answer was checked. Stored as jsonb on `questions`
// (`explain`, `verification`); read here defensively, since an admin may have changed the
// answer after the tool wrote its explanation.

export type OptionNote = { correct: boolean; text: string }

export type Quote = {
  text: string
  /** "MOOC4 · M05 · Bài 1- Wireframes (transcript)" */
  source: string
}

export type Explanation = {
  /** By original option key (A-F), like `QuizQuestion.answers` */
  options: Record<string, OptionNote>
  quote: Quote | null
}

export type CheckStatus = 'confirmed' | 'added' | 'corrected' | 'kept'

export type AnswerCheck = {
  status: CheckStatus
  /** "corrected": the answer the exam image showed (original keys) */
  originalAnswers: string[]
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

/**
 * The explanation of a question, or null when there is none, it is malformed, or it no longer
 * matches the stored answers (it would then contradict what the learner is told is right).
 */
export function readExplanation(raw: unknown, optionKeys: string[], answers: string[]): Explanation | null {
  if (!isObject(raw)) return null
  const options: Record<string, OptionNote> = {}
  if (isObject(raw.options)) {
    for (const [key, note] of Object.entries(raw.options)) {
      if (!optionKeys.includes(key) || !isObject(note)) continue
      if (typeof note.text !== 'string' || !note.text.trim() || typeof note.correct !== 'boolean') continue
      options[key] = { correct: note.correct, text: note.text.trim() }
    }
  }
  const noted = Object.keys(options)
  if (noted.length) {
    const markedRight = noted.filter((k) => options[k].correct)
    const answersNoted = answers.filter((k) => noted.includes(k))
    // every noted option must agree with the stored answers
    if (!sameSet(markedRight, answersNoted) || answersNoted.length === 0) return null
  }
  let quote: Quote | null = null
  if (isObject(raw.quote) && typeof raw.quote.text === 'string' && raw.quote.text.trim()) {
    quote = { text: raw.quote.text.trim(), source: typeof raw.quote.source === 'string' ? raw.quote.source : '' }
  }
  if (!noted.length && !quote) return null
  return { options, quote }
}

const STATUSES: CheckStatus[] = ['confirmed', 'added', 'corrected', 'kept']

/**
 * How the answer was checked, shown only when it still describes the stored answer: the
 * explanation agrees with it, or the answer is the one NotebookLM gave.
 */
export function readCheck(raw: unknown, optionKeys: string[], answers: string[], explanation: Explanation | null): AnswerCheck | null {
  if (!isObject(raw) || !STATUSES.includes(raw.status as CheckStatus)) return null
  const status = raw.status as CheckStatus
  const keys = (v: unknown) => (Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string' && optionKeys.includes(k)) : [])
  const agrees = !!explanation?.options && Object.keys(explanation.options).length > 0
  const nlm = keys(raw.notebooklm_answers)
  const nlmMatches = (status === 'confirmed' || status === 'added') && nlm.length > 0 && sameSet(nlm, answers)
  if (!agrees && !nlmMatches) return null
  const originalAnswers = status === 'corrected' ? keys(raw.original_answers) : []
  if (status === 'corrected' && (originalAnswers.length === 0 || sameSet(originalAnswers, answers))) return null
  return { status, originalAnswers }
}

/** Letters the learner sees (options may be shuffled) for some original keys. */
export function displayLetters(keys: string[], optionsInDisplayOrder: { key: string }[]): string[] {
  return optionsInDisplayOrder
    .map((o, i) => (keys.includes(o.key) ? String.fromCharCode(65 + i) : null))
    .filter((x): x is string => x !== null)
}
