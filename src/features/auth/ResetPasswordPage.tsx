import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, PasswordField } from '../../components/form'
import { Button } from '../../components/ui'
import { supabase } from '../../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { authErrorMessage, MIN_PASSWORD } from './errors'
import { FullPageSpinner } from './guards'
import { useAuth } from './useAuth'

/** Opened from the reset email: the link signs the user in, here they choose a new password. */
export function ResetPasswordPage() {
  const { session, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <FullPageSpinner />

  if (!session) {
    return (
      <AuthLayout title="Link không còn hiệu lực">
        <div className="space-y-4 text-sm">
          <p>Link đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Hãy yêu cầu một link mới.</p>
          <Link to="/forgot-password" className="block text-center font-semibold text-minion-500 hover:underline dark:text-minion-100">
            Gửi lại link
          </Link>
        </div>
      </AuthLayout>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`)
    if (password !== confirm) return setError('Hai mật khẩu không khớp.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setError(authErrorMessage(error))
    // Leave recovery mode: a fresh page load clears the PASSWORD_RECOVERY flag
    window.location.replace('/')
  }

  return (
    <AuthLayout title="Đặt mật khẩu mới" subtitle={session.user.email}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordField
          label="Mật khẩu mới"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`Ít nhất ${MIN_PASSWORD} ký tự.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          label="Nhập lại mật khẩu mới"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu mật khẩu'}
        </Button>
      </form>
    </AuthLayout>
  )
}
