import { describe, expect, it } from 'vitest'
import { authErrorMessage } from '../auth/errors'
import { parseEmailList } from './emails'

describe('parseEmailList', () => {
  it('splits lines, commas and spaces, lower-cases and de-duplicates', () => {
    const { emails, invalid } = parseEmailList('An@Gmail.com\nbao@fpt.edu.vn, an@gmail.com ; <cuong@x.io>')
    expect(emails).toEqual(['an@gmail.com', 'bao@fpt.edu.vn', 'cuong@x.io'])
    expect(invalid).toEqual([])
  })
  it('reports what is not an email', () => {
    expect(parseEmailList('hoang@gmail.com hoang notanemail@').invalid).toEqual(['hoang', 'notanemail@'])
  })
  it('handles empty input', () => {
    expect(parseEmailList('  \n ')).toEqual({ emails: [], invalid: [] })
  })
})

describe('authErrorMessage', () => {
  it('translates common Supabase auth errors', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'Email hoặc mật khẩu không đúng.',
    )
    expect(authErrorMessage({ message: 'Email not confirmed' })).toMatch(/chưa được xác nhận/)
    expect(authErrorMessage({ status: 429, message: 'too many' })).toMatch(/quá nhiều lần/)
    expect(authErrorMessage(null)).toBe('')
  })
})
