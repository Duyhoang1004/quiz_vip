const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/**
 * Pasted text (one per line, or separated by commas/semicolons/spaces) -> lower-cased,
 * de-duplicated emails, plus the pieces that are not emails.
 */
export function parseEmailList(text: string): { emails: string[]; invalid: string[] } {
  const emails = new Set<string>()
  const invalid: string[] = []
  for (const raw of text.split(/[\s,;]+/)) {
    const item = raw.trim().replace(/^<|>$/g, '').toLowerCase()
    if (!item) continue
    if (EMAIL.test(item)) emails.add(item)
    else invalid.push(raw.trim())
  }
  return { emails: [...emails], invalid }
}
