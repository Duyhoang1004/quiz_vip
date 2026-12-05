import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert } from '../../components/form'
import { Button, Card } from '../../components/ui'
import type { Enums, Tables } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/useAuth'
import { parseEmailList } from './emails'

type Profile = Tables<'profiles'>
type Tab = 'pending' | 'members' | 'allowlist'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

function useMembers() {
  return useQuery({
    queryKey: ['admin', 'profiles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

function useAllowlist() {
  return useQuery({
    queryKey: ['admin', 'allowed_emails'],
    queryFn: async () => {
      const { data, error } = await supabase.from('allowed_emails').select('*').order('added_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function MembersPage() {
  const [tab, setTab] = useState<Tab>('pending')
  const members = useMembers()
  const allowlist = useAllowlist()

  const pending = members.data?.filter((p) => p.status === 'pending') ?? []
  const approved = members.data?.filter((p) => p.status === 'approved') ?? []
  const blocked = members.data?.filter((p) => p.status === 'rejected' || p.status === 'revoked') ?? []

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'pending', label: 'Chờ duyệt', count: pending.length },
    { id: 'members', label: 'Thành viên', count: approved.length },
    { id: 'allowlist', label: 'Email được phép', count: allowlist.data?.length },
  ]

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Thành viên</h1>
      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-2xl bg-banana-100 p-1 dark:bg-night-card">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
              tab === t.id
                ? 'bg-white text-minion-600 shadow-sm dark:bg-night dark:text-minion-100'
                : 'hover:bg-banana-200 dark:hover:bg-night-line'
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={`ml-1.5 rounded-full px-2 py-0.5 text-xs ${
                  t.id === 'pending' && t.count > 0 ? 'bg-bad text-white' : 'bg-banana-200 dark:bg-night-line'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {(members.error || allowlist.error) && (
        <Alert tone="error">Không tải được dữ liệu: {(members.error ?? allowlist.error)?.message}</Alert>
      )}
      {members.isPending && <p className="text-sm text-slate-500">Đang tải…</p>}

      {tab === 'pending' && members.data && <PendingTab people={pending} />}
      {tab === 'members' && members.data && <MembersTab people={approved} blocked={blocked} />}
      {tab === 'allowlist' && <AllowlistTab registered={new Set(members.data?.map((p) => p.email))} />}
    </div>
  )
}

// ------------------------------------------------------------------ shared bits

function useMemberAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (args: { user: string; status?: Enums<'member_status'>; allow?: boolean; role?: Enums<'member_role'> }) => {
      if (args.role) {
        const { error } = await supabase.rpc('admin_set_member_role', { p_user: args.user, p_role: args.role })
        if (error) throw error
      }
      if (args.status) {
        const { error } = await supabase.rpc('admin_set_member_status', {
          p_user: args.user,
          p_status: args.status,
          p_add_to_allowlist: args.allow ?? false,
        })
        if (error) throw error
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })
}

function PersonRow({ person, children }: { person: Profile; children?: ReactNode }) {
  const initial = (person.display_name || person.email).charAt(0).toUpperCase()
  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {person.avatar_url ? (
          <img src={person.avatar_url} alt="" className="size-10 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-banana-300 font-bold text-ink">
            {initial}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold">
            {person.display_name || '(chưa đặt tên)'}
            {person.role === 'admin' && (
              <span className="ml-2 rounded-full bg-minion-500 px-2 py-0.5 text-xs font-semibold text-white">admin</span>
            )}
          </p>
          <p className="truncate text-sm text-slate-600 dark:text-slate-400">
            {person.email} · {dateFmt.format(new Date(person.created_at))}
          </p>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </li>
  )
}

const small = 'px-3 py-1.5 text-sm'

// ------------------------------------------------------------------ tabs

function PendingTab({ people }: { people: Profile[] }) {
  const action = useMemberAction()
  if (people.length === 0)
    return (
      <Card className="text-center text-slate-600 dark:text-slate-400">
        Không có ai đang chờ duyệt. Email trong danh sách được phép sẽ vào thẳng, không cần duyệt.
      </Card>
    )
  return (
    <Card>
      {action.error && <Alert tone="error">{action.error.message}</Alert>}
      <ul className="divide-y divide-banana-100 dark:divide-night-line">
        {people.map((p) => (
          <PersonRow key={p.id} person={p}>
            <Button className={small} disabled={action.isPending} onClick={() => action.mutate({ user: p.id, status: 'approved' })}>
              Duyệt
            </Button>
            <Button
              variant="secondary"
              className={small}
              disabled={action.isPending}
              onClick={() => action.mutate({ user: p.id, status: 'approved', allow: true })}
            >
              Duyệt + thêm vào DS
            </Button>
            <Button variant="ghost" className={small} disabled={action.isPending} onClick={() => action.mutate({ user: p.id, status: 'rejected' })}>
              Từ chối
            </Button>
          </PersonRow>
        ))}
      </ul>
    </Card>
  )
}

function MembersTab({ people, blocked }: { people: Profile[]; blocked: Profile[] }) {
  const { profile: me } = useAuth()
  const action = useMemberAction()

  function confirmThen(message: string, run: () => void) {
    if (window.confirm(message)) run()
  }

  return (
    <div className="space-y-4">
      {action.error && <Alert tone="error">{action.error.message}</Alert>}
      <Card>
        <ul className="divide-y divide-banana-100 dark:divide-night-line">
          {people.map((p) => (
            <PersonRow key={p.id} person={p}>
              {p.id === me?.id ? (
                <span className="text-sm text-slate-500">Bạn</span>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    className={small}
                    disabled={action.isPending}
                    onClick={() =>
                      confirmThen(
                        p.role === 'admin' ? `Bỏ quyền admin của ${p.email}?` : `Cho ${p.email} làm admin?`,
                        () => action.mutate({ user: p.id, role: p.role === 'admin' ? 'member' : 'admin' }),
                      )
                    }
                  >
                    {p.role === 'admin' ? 'Bỏ admin' : 'Đặt admin'}
                  </Button>
                  <Button
                    variant="ghost"
                    className={`${small} text-bad dark:text-red-300`}
                    disabled={action.isPending}
                    onClick={() =>
                      confirmThen(`Thu hồi quyền truy cập của ${p.email}? Người này sẽ không vào được nữa.`, () =>
                        action.mutate({ user: p.id, status: 'revoked' }),
                      )
                    }
                  >
                    Thu hồi
                  </Button>
                </>
              )}
            </PersonRow>
          ))}
        </ul>
      </Card>

      {blocked.length > 0 && (
        <Card>
          <h2 className="font-bold">Đã từ chối / thu hồi</h2>
          <ul className="divide-y divide-banana-100 dark:divide-night-line">
            {blocked.map((p) => (
              <PersonRow key={p.id} person={p}>
                <span className="text-sm text-slate-500">{p.status === 'rejected' ? 'Đã từ chối' : 'Đã thu hồi'}</span>
                <Button className={small} disabled={action.isPending} onClick={() => action.mutate({ user: p.id, status: 'approved' })}>
                  Duyệt lại
                </Button>
              </PersonRow>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function AllowlistTab({ registered }: { registered: Set<string> }) {
  const { profile: me } = useAuth()
  const queryClient = useQueryClient()
  const allowlist = useAllowlist()
  const [text, setText] = useState('')
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const add = useMutation({
    mutationFn: async (emails: string[]) => {
      const { error } = await supabase
        .from('allowed_emails')
        .upsert(emails.map((email) => ({ email, added_by: me?.id ?? null })), { onConflict: 'email', ignoreDuplicates: true })
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })

  const remove = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.from('allowed_emails').delete().eq('email', email)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin', 'allowed_emails'] }),
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const { emails, invalid } = parseEmailList(text)
    if (emails.length === 0) {
      setMessage({ tone: 'error', text: 'Chưa có email hợp lệ nào.' })
      return
    }
    try {
      await add.mutateAsync(emails)
      setText(invalid.join('\n'))
      setMessage({
        tone: invalid.length ? 'error' : 'success',
        text:
          `Đã thêm ${emails.length} email. Ai trong số này đã đăng ký và xác nhận email sẽ được duyệt luôn.` +
          (invalid.length ? ` Bỏ qua vì không phải email: ${invalid.join(', ')}` : ''),
      })
    } catch (err) {
      setMessage({ tone: 'error', text: `Không thêm được: ${(err as Error).message}` })
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="allow-emails" className="block font-bold">
            Thêm email được phép
          </label>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Dán một hoặc nhiều email, mỗi dòng một email (hoặc cách nhau bằng dấu phẩy). Người dùng email này sẽ vào học
            ngay sau khi xác nhận email, không cần chờ duyệt.
          </p>
          <textarea
            id="allow-emails"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'an@gmail.com\nbao@fpt.edu.vn'}
            className="w-full rounded-xl border border-banana-200 bg-white px-3.5 py-2.5 font-mono text-sm focus:border-minion-500 focus:outline-none focus:ring-2 focus:ring-minion-500/30 dark:border-night-line dark:bg-night"
          />
          {message && <Alert tone={message.tone}>{message.text}</Alert>}
          <Button type="submit" disabled={add.isPending || !text.trim()}>
            {add.isPending ? 'Đang thêm…' : 'Thêm vào danh sách'}
          </Button>
        </form>
      </Card>

      <Card>
        {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
        {allowlist.data?.length === 0 && <p className="text-center text-slate-600 dark:text-slate-400">Danh sách đang trống.</p>}
        <ul className="divide-y divide-banana-100 dark:divide-night-line">
          {allowlist.data?.map((row) => (
            <li key={row.email} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{row.email}</p>
                <p className="text-xs text-slate-500">
                  {registered.has(row.email) ? (
                    <span className="font-semibold text-ok">✓ đã đăng ký</span>
                  ) : (
                    'chưa đăng ký'
                  )}
                  {row.note ? ` · ${row.note}` : ''}
                </p>
              </div>
              <Button
                variant="ghost"
                className={small}
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Xoá ${row.email} khỏi danh sách? Tài khoản đã được duyệt vẫn giữ nguyên.`))
                    remove.mutate(row.email)
                }}
              >
                Xoá
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
