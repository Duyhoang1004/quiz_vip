// Pure helpers for scripts/import.ts: read + validate the OCR tool output, turn it into
// database rows, and decide what to do with each question. No I/O against Supabase here.

export const SUPPORTED_SCHEMA = 1
export const BUCKET = 'question-images'

export type ExamFile = {
  schema_version: number
  subject: string
  exam: string
  term: string | null
  kind: string | null
  source_url: string | null
}

/** Plain JSON, as stored in a jsonb column. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type QuestionFile = {
  id: string
  number: number
  choose: number
  text: string
  options: { key: string; text: string }[]
  answers: string[]
  answer_from: string | null
  figure: string | null
  /** null for an exam that came as text (text_extract.py): there is no screenshot */
  source_image: string | null
  qhash: string
  needs_review: boolean
  notes: string[]
  /** verify_answers.py explain-merge: reason per option + course quote (optional) */
  explain?: { [key: string]: JsonValue } | null
  /** verify_answers.py merge: how the answer was checked (optional) */
  verification?: { [key: string]: JsonValue } | null
}

export type QuestionRow = {
  id: string
  exam_id: string
  subject_code: string
  number: number
  choose: number
  text: string
  figure_path: string | null
  source_image_path: string | null
  qhash: string
  needs_review: boolean
  notes: string[]
  answer_from: string | null
  explain: { [key: string]: JsonValue } | null
  verification: { [key: string]: JsonValue } | null
}

export type OptionRow = { question_id: string; key: string; text: string; is_correct: boolean; position: number }

/** What the database already has for a question (subset of columns + options). */
export type ExistingQuestion = Omit<QuestionRow, 'exam_id' | 'subject_code' | 'number'> & {
  status: 'draft' | 'verified'
  options: Omit<OptionRow, 'question_id'>[]
}

export type Action = 'insert' | 'update' | 'unchanged' | 'keep-verified' | 'keep-verified-changed'

export const examId = (e: Pick<ExamFile, 'subject' | 'exam'>) => `${e.subject}-${e.exam}`

/** Storage path of an image: "img/025_fig.webp" -> "WDU203c/SU26_FE/025_fig.webp". */
export const storagePath = (e: Pick<ExamFile, 'subject' | 'exam'>, rel: string) =>
  `${e.subject}/${e.exam}/${rel.split('/').pop()}`

/** Problems that make an exam impossible to import (empty list = fine). */
export function validateExam(exam: ExamFile, questions: QuestionFile[]): string[] {
  const errors: string[] = []
  if (exam.schema_version !== SUPPORTED_SCHEMA)
    errors.push(`schema_version ${exam.schema_version} is not supported (expected ${SUPPORTED_SCHEMA})`)
  if (!/^[A-Za-z0-9]+$/.test(exam.subject ?? '')) errors.push(`bad subject code "${exam.subject}"`)
  if (!exam.exam) errors.push('exam name missing')
  const ids = new Set<string>()
  const prefix = `${examId(exam)}-`
  for (const q of questions) {
    const where = `question ${q.id ?? q.number}`
    if (!q.id?.startsWith(prefix)) errors.push(`${where}: id must start with ${prefix}`)
    if (ids.has(q.id)) errors.push(`${where}: duplicate id`)
    ids.add(q.id)
    if (!Number.isInteger(q.number) || q.number < 1) errors.push(`${where}: bad number`)
    if (!Number.isInteger(q.choose) || q.choose < 1 || q.choose > 6) errors.push(`${where}: bad choose`)
    if (!q.qhash) errors.push(`${where}: qhash missing`)
    if (q.source_image !== null && !q.source_image) errors.push(`${where}: source_image missing`)
    const keys = q.options?.map((o) => o.key) ?? []
    if (keys.some((k) => !/^[A-F]$/.test(k)) || new Set(keys).size !== keys.length)
      errors.push(`${where}: option keys must be unique A-F`)
    if (q.answers?.some((a) => !keys.includes(a))) errors.push(`${where}: answer not among the options`)
  }
  return errors
}

/** One question of the OCR output -> its database row and option rows. */
export function toRows(exam: ExamFile, q: QuestionFile): { question: QuestionRow; options: OptionRow[] } {
  return {
    question: {
      id: q.id,
      exam_id: examId(exam),
      subject_code: exam.subject,
      number: q.number,
      choose: q.choose,
      text: q.text,
      figure_path: q.figure ? storagePath(exam, q.figure) : null,
      source_image_path: q.source_image ? storagePath(exam, q.source_image) : null,
      qhash: q.qhash,
      // A question nobody knows the answer to always needs a look
      needs_review: q.needs_review || q.answers.length === 0,
      notes: q.notes ?? [],
      answer_from: q.answer_from,
      explain: q.explain ?? null,
      verification: q.verification ?? null,
    },
    options: q.options.map((o, i) => ({
      question_id: q.id,
      key: o.key,
      text: o.text,
      is_correct: q.answers.includes(o.key),
      position: i,
    })),
  }
}

/** JSON with object keys sorted: Postgres jsonb does not keep the key order of what was written. */
export function canonical(value: unknown): string {
  return JSON.stringify(value ?? null, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  )
}

/** Fields compared to decide whether a stored question differs from the new OCR output. */
function signature(q: Omit<ExistingQuestion, 'status'>, withNotes = true): string {
  return JSON.stringify([
    q.choose,
    q.text,
    q.figure_path,
    q.source_image_path,
    q.qhash,
    q.needs_review,
    q.notes,
    q.answer_from,
    withNotes ? canonical(q.explain) : null,
    withNotes ? canonical(q.verification) : null,
    [...q.options]
      .sort((a, b) => a.position - b.position)
      .map((o) => [o.key, o.text, o.is_correct, o.position]),
  ])
}

/**
 * What to do with one incoming question:
 * new -> insert; stored draft -> update if different; verified by an admin -> never overwrite.
 */
export function decide(incoming: { question: QuestionRow; options: OptionRow[] }, existing?: ExistingQuestion): Action {
  if (!existing) return 'insert'
  // explain/verification of a verified question are refreshed separately (annotationsChanged)
  const notes = existing.status !== 'verified'
  const same =
    signature({ ...incoming.question, options: incoming.options }, notes) === signature(existing, notes)
  if (existing.status === 'verified') return same ? 'keep-verified' : 'keep-verified-changed'
  return same ? 'unchanged' : 'update'
}

/**
 * A question an admin verified keeps its text and answers, but its explanation and answer check
 * still follow the tool: true when those two differ from what is stored.
 * (The web shows an explanation only if it agrees with the stored answers.)
 */
export function annotationsChanged(incoming: { question: QuestionRow }, existing?: ExistingQuestion): boolean {
  if (!existing || existing.status !== 'verified') return false
  return (
    canonical(incoming.question.explain) !== canonical(existing.explain) ||
    canonical(incoming.question.verification) !== canonical(existing.verification)
  )
}
