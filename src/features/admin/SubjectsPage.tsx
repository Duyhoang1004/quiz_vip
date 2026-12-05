import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Alert, TextField } from '../../components/form'
import { Button, Card } from '../../components/ui'
import type { Tables } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'

type Subject = Tables<'subjects'>
type Summary = Tables<'subject_summary'>
type Exam = Tables<'exams'>

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

function useSubjects() {
  return useQuery({
    queryKey: ['admin', 'subjects'],
    queryFn: async () => {
      const [subjects, summary, exams] = await Promise.all([
        supabase.from('subjects').select('*').order('sort_order').order('code'),
        supabase.from('subject_summary').select('*'),
        supabase.from('exams').select('*').order('name'),
      ])
      const error = subjects.error ?? summary.error ?? exams.error
      if (error) throw error
      const stats = new Map((summary.data ?? []).map((s) => [s.code, s]))
      return (subjects.data ?? []).map((s) => ({
        subject: s,
        stats: stats.get(s.code),
        exams: (exams.data ?? []).filter((e) => e.subject_code === s.code),
      }))
    },
  })
}

/** /admin/subjects: name, group and publish the subjects the import script created. */
export function SubjectsPage() {
  const { data, error, isPending } = useSubjects()

  return (
    <div className="space-y-4">
      {error && <Alert tone="error">Không tải được danh sách môn: {error.message}</Alert>}
      {isPending && <p className="text-sm text-slate-500">Đang tải…</p>}
      {data?.length === 0 && (
        <Card className="space-y-2 text-sm">
          <p className="font-bold">Chưa có môn nào.</p>
          <p className="text-slate-600 dark:text-slate-400">
            Môn được tạo khi chạy script import trên máy admin, ví dụ:
          </p>
          <pre className="overflow-x-auto rounded-xl bg-night p-3 text-xs text-slate-100">
            npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c
          </pre>
        </Card>
      )}
      {data?.map((row) => (
        <SubjectCard key={row.subject.code} subject={row.subject} stats={row.stats} exams={row.exams} />
      ))}
    </div>
  )
}

function SubjectCard({ subject, stats, exams }: { subject: Subject; stats?: Summary; exams: Exam[] }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({
    name: subject.name,
    category: subject.category ?? '',
    description: subject.description ?? '',
    sort_order: String(subject.sort_order),
  })

  const save = useMutation({
    mutationFn: async (patch: Partial<Subject>) => {
      const { error } = await supabase.from('subjects').update(patch).eq('code', subject.code)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate(
      {
        name: form.name.trim() || subject.code,
        category: form.category.trim() || null,
        description: form.description.trim() || null,
        sort_order: Number.parseInt(form.sort_order, 10) || 0,
      },
      { onSuccess: () => setEditing(false) },
    )
  }

  function togglePublish() {
    const next = !subject.is_published
    const missing = stats?.missing_answer_count ?? 0
    const message = next
      ? `Công khai ${subject.code} cho mọi thành viên?` +
        (missing ? `\n\n${missing} câu chưa có đáp án sẽ không xuất hiện khi học cho đến khi được nhập đáp án.` : '')
      : `Ẩn ${subject.code}? Thành viên sẽ không thấy môn này nữa (tiến độ của họ vẫn được giữ).`
    if (window.confirm(message)) save.mutate({ is_published: next })
  }

  const n = (v: number | null | undefined) => v ?? 0

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold">{subject.code}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                subject.is_published ? 'bg-ok text-white' : 'bg-slate-200 text-slate-700 dark:bg-night-line dark:text-slate-200'
              }`}
            >
              {subject.is_published ? 'Công khai' : 'Đang ẩn'}
            </span>
            {subject.category && (
              <span className="rounded-full bg-banana-200 px-2.5 py-0.5 text-xs font-semibold text-ink">{subject.category}</span>
            )}
          </div>
          <p className="truncate text-slate-700 dark:text-slate-300">
            {subject.name === subject.code ? <i className="text-slate-500">Chưa đặt tên môn</i> : subject.name}
          </p>
          {subject.description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subject.description}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" className="px-3 py-1.5 text-sm" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Đóng' : 'Sửa'}
          </Button>
          <Button
            variant={subject.is_published ? 'ghost' : 'primary'}
            className="px-3 py-1.5 text-sm"
            disabled={save.isPending}
            onClick={togglePublish}
          >
            {subject.is_published ? 'Ẩn môn' : 'Công khai'}
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Đề', n(stats?.exam_count)],
          ['Câu không trùng', n(stats?.bank_count)],
          ['Chờ đáp án', n(stats?.missing_answer_count)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-banana-50 p-2 dark:bg-night">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className={`text-xl font-extrabold ${label === 'Chờ đáp án' && Number(value) > 0 ? 'text-bad' : ''}`}>{value}</dd>
          </div>
        ))}
      </dl>

      {save.error && <Alert tone="error">{save.error.message}</Alert>}

      {editing && (
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <TextField label="Tên môn" value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField
            label="Nhóm"
            hint="Ví dụ: SE · Kỳ 4. Trang chủ gom môn theo nhóm."
            value={form.category}
            maxLength={60}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <div className="sm:col-span-2">
            <TextField
              label="Mô tả ngắn"
              value={form.description}
              maxLength={300}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <TextField
            label="Thứ tự hiển thị"
            type="number"
            hint="Số nhỏ hiện trước."
            value={form.sort_order}
            onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
          />
          <div className="flex items-end">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </div>
        </form>
      )}

      {exams.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-minion-500 dark:text-minion-100">
            {exams.length} đề đã import
          </summary>
          <ul className="mt-2 divide-y divide-banana-100 dark:divide-night-line">
            {exams.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span className="font-semibold">{e.name}</span>
                <span className="text-slate-500">{e.question_count} câu</span>
                <span className="text-slate-500">import {dateFmt.format(new Date(e.imported_at))}</span>
                {e.source_url && (
                  <a href={e.source_url} target="_blank" rel="noreferrer" className="text-minion-500 hover:underline dark:text-minion-100">
                    nguồn ↗
                  </a>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  )
}
