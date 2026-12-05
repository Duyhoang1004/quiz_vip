import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, TextField } from '../../components/form'
import { Button } from '../../components/ui'
import { appUrl, supabase } from '../../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { authErrorMessage } from './errors'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: appUrl('/reset-password'),
    })
    setBusy(false)
    if (error) setError(authErrorMessage(error))
    else setSent(true)
  }

  return (
    <AuthLayout title="Quên mật khẩu" subtitle="Nhập email đã đăng ký, QuizBanana sẽ gửi link đặt lại mật khẩu.">
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success">
            Nếu <b>{email.trim()}</b> có tài khoản, link đặt lại mật khẩu đã được gửi. Nhớ xem cả mục Spam.
          </Alert>
          <Link to="/login" className="block text-center text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
            ← Về trang đăng nhập
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Đang gửi…' : 'Gửi link đặt lại'}
          </Button>
          <Link to="/login" className="block text-center text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
            ← Về trang đăng nhập
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
