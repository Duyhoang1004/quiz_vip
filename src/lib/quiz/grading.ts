/** A question is right only when exactly the correct keys are chosen (order does not matter). */
export function isCorrect(correctKeys: readonly string[], chosen: readonly string[]): boolean {
  if (correctKeys.length === 0) return false // no answer known: never counts as right
  const want = new Set(correctKeys)
  const got = new Set(chosen)
  return want.size === got.size && [...want].every((k) => got.has(k))
}

/** Score on a 10-point scale, rounded to 2 decimals (8.25, 10, 0). */
export function scoreOutOf10(correct: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((correct / total) * 1000) / 100
}
