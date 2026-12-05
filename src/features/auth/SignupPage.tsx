import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, PasswordField, TextField } from '../../components/form'
import { Button } from '../../components/ui'
import { appUrl, supabase } from '../../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { authErrorMessage, MIN_PASSWORD } from './errors'
import { GoogleButton } from './GoogleButton'


export function SignupPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`)
    if (password !== confirm) return setError('Hai mật khẩu không khớp.')

    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: appUrl('/'),
      },
    })
    setBusy(false)
    if (error) return setError(authErrorMessage(error))
    // With "Confirm email" on there is no session yet. (If it were off, the listener
    // would already have signed the user in and GuestOnly redirects.)
    if (!data.session) setSentTo(email.trim())
  }

  if (sentTo) {
    return (
      <AuthLayout title="Kiểm tra hộp thư 📬">
        <div className="space-y-4 text-sm">
          <p>
            Nếu <b>{sentTo}</b> chưa có tài khoản, QuizBanana vừa gửi một email xác nhận tới địa chỉ này. Bấm link
            trong email để kích hoạt tài khoản.
          </p>
          <p className="text-slate-600 dark:text-slate-400">
            Không thấy email? Xem trong mục Spam/Quảng cáo. Nếu email đã có tài khoản từ trước, hãy đăng nhập hoặc dùng
            "Quên mật khẩu".
          </p>
          <Link to="/login" className="block text-center font-semibold text-minion-500 hover:underline dark:text-minion-100">
            ← Về trang đăng nhập
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Tạo tài khoản" subtitle="Sau khi xác nhận email, admin sẽ duyệt để bạn vào nhóm.">
      <div className="space-y-4">
        <GoogleButton onError={setError} />
        <div className="flex items-center gap-3 text-xs font-medium uppercase text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-night-line" />
          hoặc đăng ký bằng email
          <span className="h-px flex-1 bg-slate-200 dark:bg-night-line" />
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Tên hiển thị"
            autoComplete="nickname"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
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
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            hint={`Ít nhất ${MIN_PASSWORD} ký tự.`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordField
            label="Nhập lại mật khẩu"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
          </Button>
        </form>
        <p className="text-center text-sm">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-minion-500 hover:underline dark:text-minion-100">
            Đăng nhập
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
