import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Alert, PasswordField, TextField } from '../../components/form'
import { Button, Card } from '../../components/ui'
import { supabase } from '../../lib/supabase'
import { authErrorMessage, MIN_PASSWORD } from '../auth/errors'
import { useAuth } from '../auth/useAuth'

const providerName: Record<string, string> = { google: 'Google', email: 'Email + mật khẩu' }

export function ProfilePage() {
  const { session, profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwMessage, setPwMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const providers = session?.user.identities?.map((i) => i.provider) ?? []
  const hasPassword = providers.includes('email')

  const saveName = useMutation({
    mutationFn: async (displayName: string) => {
      const { error } = await supabase.from('profiles').update({ display_name: displayName }).eq('id', profile!.id)
      if (error) throw error
    },
    onSuccess: () => refreshProfile(),
  })

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setPwMessage(null)
    if (password.length < MIN_PASSWORD) return setPwMessage({ tone: 'error', text: `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.` })
    if (password !== confirm) return setPwMessage({ tone: 'error', text: 'Hai mật khẩu không khớp.' })
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return setPwMessage({ tone: 'error', text: authErrorMessage(error) })
    setPassword('')
    setConfirm('')
    setPwMessage({
      tone: 'success',
      text: hasPassword ? 'Đã đổi mật khẩu.' : 'Đã đặt mật khẩu. Từ giờ bạn đăng nhập được bằng email + mật khẩu.',
    })
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-2xl font-extrabold">Hồ sơ</h1>

      <Card className="space-y-4">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Email</p>
          <p className="font-semibold">{profile?.email}</p>
        </div>
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Cách đăng nhập</p>
          <p className="font-semibold">{providers.map((p) => providerName[p] ?? p).join(', ') || '—'}</p>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            saveName.mutate(name.trim())
          }}
        >
          <TextField label="Tên hiển thị" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          {saveName.isSuccess && <Alert tone="success">Đã lưu tên.</Alert>}
          {saveName.error && <Alert tone="error">{saveName.error.message}</Alert>}
          <Button type="submit" disabled={saveName.isPending || !name.trim() || name.trim() === profile?.display_name}>
            Lưu tên
          </Button>
        </form>
      </Card>

      <Card>
        <form onSubmit={changePassword} className="space-y-3">
          <h2 className="font-bold">{hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}</h2>
          {!hasPassword && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Bạn đang đăng nhập bằng Google. Đặt mật khẩu nếu muốn đăng nhập thêm bằng email + mật khẩu.
            </p>
          )}
          <PasswordField
            label="Mật khẩu mới"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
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
          {pwMessage && <Alert tone={pwMessage.tone}>{pwMessage.text}</Alert>}
          <Button type="submit" variant="secondary">
            {hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
