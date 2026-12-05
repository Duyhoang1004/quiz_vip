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

export type QuestionFile = {
  id: string
  number: number
  choose: number
  text: string
  options: { key: string; text: string }[]
  answers: string[]
  answer_from: string | null
  figure: string | null
  source_image: string
  qhash: string
  needs_review: boolean
  notes: string[]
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
    if (!q.source_image) errors.push(`${where}: source_image missing`)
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

/** Fields compared to decide whether a stored question differs from the new OCR output. */
function signature(q: Omit<ExistingQuestion, 'status'>): string {
  return JSON.stringify([
    q.choose,
    q.text,
    q.figure_path,
    q.source_image_path,
    q.qhash,
    q.needs_review,
    q.notes,
    q.answer_from,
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
  const same =
    signature({ ...incoming.question, options: incoming.options }) === signature(existing)
  if (existing.status === 'verified') return same ? 'keep-verified' : 'keep-verified-changed'
  return same ? 'unchanged' : 'update'
}
