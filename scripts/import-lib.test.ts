import { describe, expect, it } from 'vitest'
import {
  annotationsChanged,
  canonical,
  decide,
  storagePath,
  toRows,
  validateExam,
  type ExamFile,
  type ExistingQuestion,
  type QuestionFile,
} from './import-lib.ts'

const exam: ExamFile = { schema_version: 1, subject: 'WDU203c', exam: 'SU26_FE', term: 'SU26', kind: 'FE', source_url: null }
const q: QuestionFile = {
  id: 'WDU203c-SU26_FE-022',
  number: 22,
  choose: 1,
  text: 'This example would most likely be an example of:',
  options: [
    { key: 'A', text: 'Wireframes' },
    { key: 'B', text: 'Hi-Fi Prototype' },
  ],
  answers: ['B'],
  answer_from: null,
  figure: 'img/022_fig.webp',
  source_image: 'img/022.webp',
  qhash: '5defaaa68537c4f7',
  needs_review: false,
  notes: [],
}

const stored = (status: 'draft' | 'verified', patch: Partial<ExistingQuestion> = {}): ExistingQuestion => {
  const { question, options } = toRows(exam, q)
  return {
    ...question,
    status,
    options: options.map((o) => ({ key: o.key, text: o.text, is_correct: o.is_correct, position: o.position })),
    ...patch,
  }
}

describe('toRows', () => {
  it('maps paths, answers and positions', () => {
    const { question, options } = toRows(exam, q)
    expect(question.exam_id).toBe('WDU203c-SU26_FE')
    expect(question.figure_path).toBe('WDU203c/SU26_FE/022_fig.webp')
    expect(question.source_image_path).toBe('WDU203c/SU26_FE/022.webp')
    expect(options.map((o) => [o.key, o.is_correct, o.position])).toEqual([
      ['A', false, 0],
      ['B', true, 1],
    ])
  })
  it('flags questions without an answer for review', () => {
    expect(toRows(exam, { ...q, answers: [] }).question.needs_review).toBe(true)
  })
  it('storagePath keeps only the file name', () => {
    expect(storagePath(exam, 'img/001.webp')).toBe('WDU203c/SU26_FE/001.webp')
  })
})

describe('validateExam', () => {
  it('accepts good data', () => {
    expect(validateExam(exam, [q])).toEqual([])
  })
  it('accepts a question without a screenshot (exam given as text), not an empty path', () => {
    expect(validateExam(exam, [{ ...q, source_image: null }])).toEqual([])
    expect(toRows(exam, { ...q, source_image: null }).question.source_image_path).toBeNull()
    expect(validateExam(exam, [{ ...q, source_image: '' }]).join('\n')).toMatch(/source_image missing/)
  })
  it('rejects unknown schema, wrong ids, bad options and answers', () => {
    const errors = validateExam({ ...exam, schema_version: 2 }, [
      { ...q, id: 'OTHER-001' },
      { ...q, options: [{ key: 'A', text: 'x' }, { key: 'A', text: 'y' }] },
      { ...q, id: 'WDU203c-SU26_FE-030', answers: ['E'] },
    ])
    expect(errors.join('\n')).toMatch(/schema_version 2/)
    expect(errors.join('\n')).toMatch(/id must start with WDU203c-SU26_FE-/)
    expect(errors.join('\n')).toMatch(/unique A-F/)
    expect(errors.join('\n')).toMatch(/answer not among the options/)
  })
})

describe('decide', () => {
  const incoming = toRows(exam, q)
  it('inserts new questions', () => {
    expect(decide(incoming)).toBe('insert')
  })
  it('leaves identical drafts alone and updates changed drafts', () => {
    expect(decide(incoming, stored('draft'))).toBe('unchanged')
    expect(decide(incoming, stored('draft', { text: 'old OCR text' }))).toBe('update')
  })
  it('never overwrites a question an admin verified', () => {
    expect(decide(incoming, stored('verified'))).toBe('keep-verified')
    expect(decide(incoming, stored('verified', { text: 'fixed by admin' }))).toBe('keep-verified-changed')
  })
  it('notices a changed answer even when the text is the same', () => {
    const changed = stored('draft')
    changed.options = changed.options.map((o) => ({ ...o, is_correct: o.key === 'A' }))
    expect(decide(incoming, changed)).toBe('update')
  })
})

describe('explanations', () => {
  const explain = {
    options: { A: { correct: false, text: 'Wireframe chỉ là khung bố cục' }, B: { correct: true, text: 'Màn hình đã hoàn chỉnh' } },
    quote: { text: 'High-fidelity prototypes …', source: 'MOOC4 · M05', method: 'reviewed' },
  }
  const verification = { status: 'kept', confidence: 'TB' }
  const withNotes = toRows(exam, { ...q, explain, verification })

  it('carries explain and verification into the question row (null when absent)', () => {
    expect(withNotes.question.explain).toEqual(explain)
    expect(toRows(exam, q).question.explain).toBeNull()
    expect(toRows(exam, q).question.verification).toBeNull()
  })
  it('compares JSON whatever the key order (jsonb sorts keys)', () => {
    expect(canonical({ b: 1, a: { d: 2, c: [3, { f: 4, e: 5 }] } })).toBe(canonical({ a: { c: [3, { e: 5, f: 4 }], d: 2 }, b: 1 }))
    expect(canonical({ a: 1 })).not.toBe(canonical({ a: 2 }))
  })
  it('updates a draft whose explanation changed', () => {
    expect(decide(withNotes, stored('draft'))).toBe('update')
    expect(decide(withNotes, stored('draft', { explain: { quote: explain.quote, options: explain.options }, verification }))).toBe('unchanged')
  })
  it('refreshes only the notes of a verified question', () => {
    expect(decide(withNotes, stored('verified'))).toBe('keep-verified')
    expect(annotationsChanged(withNotes, stored('verified'))).toBe(true)
    expect(annotationsChanged(withNotes, stored('verified', { explain, verification }))).toBe(false)
    expect(annotationsChanged(withNotes, stored('draft'))).toBe(false)
    expect(annotationsChanged(withNotes)).toBe(false)
  })
})
