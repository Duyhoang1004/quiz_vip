/** Supabase Auth error -> message for the user, in Vietnamese. */
export function authErrorMessage(error: { message?: string; code?: string; status?: number } | null): string {
  if (!error) return ''
  const code = error.code ?? ''
  const msg = (error.message ?? '').toLowerCase()

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials'))
    return 'Email hoặc mật khẩu không đúng.'
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed'))
    return 'Email chưa được xác nhận. Mở hộp thư (cả mục Spam) và bấm link xác nhận.'
  if (code === 'user_already_exists' || msg.includes('already registered'))
    return 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".'
  if (code === 'weak_password' || msg.includes('password should be'))
    return 'Mật khẩu quá yếu. Dùng ít nhất 8 ký tự, nên có cả chữ và số.'
  if (code === 'same_password') return 'Mật khẩu mới phải khác mật khẩu cũ.'
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429)
    return 'Thao tác quá nhiều lần. Đợi vài phút rồi thử lại.'
  if (code === 'validation_failed' || msg.includes('invalid format') || msg.includes('unable to validate email'))
    return 'Email không hợp lệ.'
  if (code === 'signup_disabled') return 'Đăng ký đang tạm tắt.'
  if (msg.includes('failed to fetch') || msg.includes('network'))
    return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
  return `Có lỗi xảy ra: ${error.message ?? 'không rõ'}`
}

/** Shortest password accepted at sign-up and reset (Supabase default is 6). */
export const MIN_PASSWORD = 8
