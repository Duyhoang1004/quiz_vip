import { describe, expect, it } from 'vitest'
import { displayLetters, readCheck, readExplanation } from './explain'

const keys = ['A', 'B', 'C', 'D']
const explain = {
  options: {
    A: { correct: false, text: 'Wireframe trả lời được câu hỏi này' },
    B: { correct: false, text: 'Bố cục kiểm tra được trên wireframe' },
    C: { correct: true, text: ' Wireframe không cho biết thứ tự nội dung ' },
    D: { correct: false, text: 'Điều hướng thể hiện được' },
  },
  by: 'NotebookLM',
  quote: { text: 'It also does not tell us much about how content would be ordered.', source: 'MOOC4 · M05 · Wireframes (transcript)', method: 'notebooklm' },
}

describe('readExplanation', () => {
  it('reads notes per option and the quote', () => {
    const e = readExplanation(explain, keys, ['C'])!
    expect(e.options.C).toEqual({ correct: true, text: 'Wireframe không cho biết thứ tự nội dung' })
    expect(Object.keys(e.options)).toEqual(['A', 'B', 'C', 'D'])
    expect(e.quote?.source).toMatch(/MOOC4/)
  })
  it('hides an explanation that disagrees with the stored answer', () => {
    // an admin kept A: the explanation argues for C
    expect(readExplanation(explain, keys, ['A'])).toBeNull()
  })
  it('handles multiple answers', () => {
    const multi = { options: { A: { correct: true, text: 'x' }, B: { correct: false, text: 'y' }, C: { correct: true, text: 'z' } } }
    expect(readExplanation(multi, ['A', 'B', 'C'], ['A', 'C'])).not.toBeNull()
    expect(readExplanation(multi, ['A', 'B', 'C'], ['A'])).toBeNull()
  })
  it('drops notes for unknown or malformed options, and returns null when nothing is left', () => {
    const odd = { options: { Z: { correct: true, text: 'x' }, A: { correct: 'yes', text: 'y' } } }
    expect(readExplanation(odd, keys, ['A'])).toBeNull()
    expect(readExplanation(null, keys, ['A'])).toBeNull()
    expect(readExplanation('text', keys, ['A'])).toBeNull()
  })
  it('keeps a quote alone (figure questions may have no notes)', () => {
    expect(readExplanation({ quote: { text: 'q', source: 's' } }, keys, ['A'])).toEqual({ options: {}, quote: { text: 'q', source: 's' } })
  })
})

describe('readCheck', () => {
  const e = readExplanation(explain, keys, ['C'])
  it('shows the check when the explanation agrees', () => {
    expect(readCheck({ status: 'confirmed', notebooklm_answers: ['C'] }, keys, ['C'], e)).toEqual({ status: 'confirmed', originalAnswers: [] })
  })
  it('keeps the original answer of a correction', () => {
    expect(readCheck({ status: 'corrected', original_answers: ['A'], notebooklm_answers: ['C'] }, keys, ['C'], e)).toEqual({
      status: 'corrected',
      originalAnswers: ['A'],
    })
  })
  it('without an explanation, trusts only an answer equal to NotebookLM’s', () => {
    expect(readCheck({ status: 'added', notebooklm_answers: ['B'] }, keys, ['B'], null)?.status).toBe('added')
    expect(readCheck({ status: 'added', notebooklm_answers: ['B'] }, keys, ['A'], null)).toBeNull()
    expect(readCheck({ status: 'kept' }, keys, ['A'], null)).toBeNull()
  })
  it('ignores unknown statuses (disputed is not settled)', () => {
    expect(readCheck({ status: 'disputed' }, keys, ['C'], e)).toBeNull()
    expect(readCheck(undefined, keys, ['C'], e)).toBeNull()
  })
})

describe('displayLetters', () => {
  it('maps original keys to the letters shown after shuffling', () => {
    expect(displayLetters(['A'], [{ key: 'C' }, { key: 'A' }, { key: 'B' }])).toEqual(['B'])
  })
})
