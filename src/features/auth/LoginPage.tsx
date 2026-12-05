import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, PasswordField, TextField } from '../../components/form'
import { Button } from '../../components/ui'
import { supabase } from '../../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { authErrorMessage } from './errors'
import { GoogleButton } from './GoogleButton'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    // On success the auth listener updates the session and GuestOnly redirects
    if (error) setError(authErrorMessage(error))
  }

  return (
    <AuthLayout title="Đăng nhập">
      <div className="space-y-4">
        <GoogleButton onError={setError} />
        <div className="flex items-center gap-3 text-xs font-medium uppercase text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-night-line" />
          hoặc
          <span className="h-px flex-1 bg-slate-200 dark:bg-night-line" />
        </div>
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
          <PasswordField
            label="Mật khẩu"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </Button>
        </form>
        <div className="flex justify-between text-sm">
          <Link to="/forgot-password" className="font-semibold text-minion-500 hover:underline dark:text-minion-100">
            Quên mật khẩu?
          </Link>
          <Link to="/signup" className="font-semibold text-minion-500 hover:underline dark:text-minion-100">
            Tạo tài khoản
          </Link>
        </div>
      </div>
    </AuthLayout>
  )
}
