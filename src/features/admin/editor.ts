// Pure helpers for the question editor's option list.

export type EditOption = { key: string; text: string; is_correct: boolean }

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/** First letter A-F not used yet, or null when all six are taken. */
export function nextFreeKey(options: EditOption[]): string | null {
  const used = new Set(options.map((o) => o.key))
  return LETTERS.find((l) => !used.has(l)) ?? null
}

/** Tick/untick an option. With choose = 1 the tick moves (radio behaviour). */
export function toggleCorrect(options: EditOption[], key: string, choose: number): EditOption[] {
  const target = options.find((o) => o.key === key)
  if (!target) return options
  if (choose === 1) return options.map((o) => ({ ...o, is_correct: o.key === key ? !o.is_correct : false }))
  return options.map((o) => (o.key === key ? { ...o, is_correct: !o.is_correct } : o))
}

export function addOption(options: EditOption[]): EditOption[] {
  const key = nextFreeKey(options)
  return key ? [...options, { key, text: '', is_correct: false }] : options
}

export function removeOption(options: EditOption[], key: string): EditOption[] {
  return options.length > 2 ? options.filter((o) => o.key !== key) : options
}

/** Problems that stop "save & verify" (the database checks the same rules). */
export function verifyProblems(text: string, choose: number, options: EditOption[]): string[] {
  const problems: string[] = []
  if (!text.trim()) problems.push('Câu hỏi đang trống.')
  if (options.length < 2) problems.push('Cần ít nhất 2 đáp án.')
  if (options.some((o) => !o.text.trim())) problems.push('Có đáp án đang trống.')
  const correct = options.filter((o) => o.is_correct).length
  if (correct !== choose) problems.push(`Cần đánh dấu đúng ${choose} đáp án đúng (đang có ${correct}).`)
  return problems
}
