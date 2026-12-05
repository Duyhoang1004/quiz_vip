import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '../../components/form'
import { Lightbox } from '../../components/Lightbox'
import { Button, Card } from '../../components/ui'
import { useAuth } from '../auth/useAuth'
import { imageUrl } from '../study/api'
import { addOption, removeOption, toggleCorrect, verifyProblems, type EditOption } from './editor'
import { loadQueue, resolveReport, saveQuestion, useEditableQuestion } from './questionsApi'

export function QuestionEditorPage() {
  const { id = '' } = useParams()
  const { data, error, isPending } = useEditableQuestion(id)

  if (isPending) return <p className="text-sm text-slate-500">Đang tải câu hỏi…</p>
  if (error) return <Alert tone="error">{error.message}</Alert>
  if (!data?.question)
    return (
      <Card className="text-center">
        <p className="font-bold">Không tìm thấy câu {id}</p>
        <Link to="/admin/review" className="mt-2 inline-block font-semibold text-minion-500 hover:underline">
          ← Duyệt câu
        </Link>
      </Card>
    )
  // Remount the form when moving to another question so its state starts fresh
  return <Editor key={data.question.id + data.question.updated_at} data={data as EditorData} />
}

type EditorData = {
  question: {
    id: string
    text: string
    choose: number
    number: number
    status: 'draft' | 'verified'
    needs_review: boolean
    notes: string[]
    answer_from: string | null
    explanation: string | null
    figure_path: string | null
    source_image_path: string | null
    options: { key: string; text: string; is_correct: boolean; position: number }[]
    exams: { name: string } | null
  }
  reports: { id: number; message: string; created_at: string; reporter: { display_name: string | null; email: string } | null }[]
}

function Editor({ data }: { data: EditorData }) {
  const q = data.question
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { profile } = useAuth()
  const [text, setText] = useState(q.text)
  const [choose, setChoose] = useState(q.choose)
  const [options, setOptions] = useState<EditOption[]>(
    [...q.options].sort((a, b) => a.position - b.position).map(({ key, text, is_correct }) => ({ key, text, is_correct })),
  )
  const [keepFigure, setKeepFigure] = useState(!!q.figure_path)
  const [explanation, setExplanation] = useState(q.explanation ?? '')
  const [zoom, setZoom] = useState<string | null>(null)
  const [saved, setSaved] = useState('')

  const queue = loadQueue()
  const pos = queue.indexOf(q.id)
  const nextId = pos >= 0 ? queue[pos + 1] : undefined
  const prevId = pos > 0 ? queue[pos - 1] : undefined
  const go = (target?: string) => target && navigate(`/admin/questions/${encodeURIComponent(target)}`)
  const problems = verifyProblems(text, choose, options)

  const save = useMutation({
    mutationFn: (verify: boolean) => saveQuestion({ id: q.id, text, choose, options, verify, keepFigure, explanation }),
    onSuccess: async (_, verify) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      await queryClient.invalidateQueries({ queryKey: ['study'] })
      if (verify && nextId) go(nextId)
      else setSaved(verify ? 'Đã lưu và duyệt. Đây là câu cuối trong danh sách.' : 'Đã lưu nháp.')
    },
  })

  const resolve = useMutation({
    mutationFn: ({ reportId, fixed }: { reportId: number; fixed: boolean }) =>
      resolveReport(reportId, fixed ? 'fixed' : 'rejected', profile!.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })

  // Ctrl+Enter: save & verify. J / K: next / previous question (outside text fields).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (!problems.length && !save.isPending) save.mutate(true)
        return
      }
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (e.key === 'j') go(nextId)
      if (e.key === 'k') go(prevId)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const source = imageUrl(q.source_image_path)
  const figure = imageUrl(q.figure_path)
  const field =
    'w-full rounded-xl border border-banana-200 bg-white px-3 py-2 focus:border-minion-500 focus:outline-none focus:ring-2 focus:ring-minion-500/30 dark:border-night-line dark:bg-night'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/admin/review" className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
          ← Duyệt câu
        </Link>
        <h1 className="text-lg font-extrabold">
          {q.exams?.name} · Câu {q.number}
        </h1>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            q.status === 'verified' ? 'bg-ok text-white' : 'bg-slate-200 text-slate-700 dark:bg-night-line dark:text-slate-200'
          }`}
        >
          {q.status === 'verified' ? 'Đã duyệt' : 'Nháp'}
        </span>
        {pos >= 0 && (
          <span className="ml-auto flex items-center gap-2 text-sm">
            <Button variant="ghost" className="px-2 py-1 text-sm" disabled={!prevId} onClick={() => go(prevId)}>
              ← K
            </Button>
            {pos + 1}/{queue.length}
            <Button variant="ghost" className="px-2 py-1 text-sm" disabled={!nextId} onClick={() => go(nextId)}>
              J →
            </Button>
          </span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Original screenshot: the truth to compare against */}
        <Card className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <p className="text-sm font-semibold text-slate-500">Ảnh gốc (bấm để phóng to)</p>
          {source ? (
            <button type="button" onClick={() => setZoom(source)} className="block w-full cursor-zoom-in">
              <img src={source} alt="Ảnh gốc của câu hỏi" className="w-full rounded-xl border border-banana-200 dark:border-night-line" />
            </button>
          ) : (
            <p className="text-sm text-slate-500">Không có ảnh gốc.</p>
          )}
          {q.notes.length > 0 && (
            <div className="rounded-xl bg-banana-50 p-3 text-xs dark:bg-night">
              <p className="font-semibold">Ghi chú từ OCR</p>
              <ul className="mt-1 list-inside list-disc text-slate-600 dark:text-slate-400">
                {q.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          {q.answer_from && (
            <p className="text-xs text-slate-500">Đáp án được lấy từ câu trùng ở đề {q.answer_from.replace('#', ' câu ')}.</p>
          )}
        </Card>

        <Card className="space-y-4">
          {data.reports.length > 0 && (
            <div className="space-y-2 rounded-xl border border-bad/30 bg-red-50 p-3 text-sm dark:bg-red-950/30">
              <p className="font-bold text-red-800 dark:text-red-200">⚑ {data.reports.length} báo lỗi đang chờ</p>
              {data.reports.map((r) => (
                <div key={r.id} className="space-y-1">
                  <p>
                    “{r.message}” <span className="text-xs text-slate-500">— {r.reporter?.display_name || r.reporter?.email}</span>
                  </p>
                  <div className="flex gap-2">
                    <Button className="px-2 py-1 text-xs" disabled={resolve.isPending} onClick={() => resolve.mutate({ reportId: r.id, fixed: true })}>
                      Đã sửa
                    </Button>
                    <Button variant="ghost" className="px-2 py-1 text-xs" disabled={resolve.isPending} onClick={() => resolve.mutate({ reportId: r.id, fixed: false })}>
                      Bỏ qua
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="q-text" className="block text-sm font-semibold">
              Câu hỏi
            </label>
            <textarea id="q-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} className={field} />
            <p className="text-xs text-slate-500">Xuống dòng sẽ được giữ (dùng cho các ý I, II, III…).</p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="q-choose" className="text-sm font-semibold">
              Số đáp án cần chọn
            </label>
            <select
              id="q-choose"
              value={choose}
              onChange={(e) => {
                const n = Number(e.target.value)
                setChoose(n)
                // Going down to one answer keeps only the first tick
                if (n === 1) {
                  const first = options.find((o) => o.is_correct)?.key
                  setOptions(options.map((o) => ({ ...o, is_correct: o.key === first })))
                }
              }}
              className="rounded-xl border border-banana-200 bg-white px-3 py-1.5 dark:border-night-line dark:bg-night"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Đáp án (tick vào đáp án đúng)</legend>
            {options.map((o) => (
              <div key={o.key} className="flex items-center gap-2">
                <label className="flex items-center gap-2" title="Đáp án đúng">
                  <input
                    type={choose === 1 ? 'radio' : 'checkbox'}
                    name="correct"
                    checked={o.is_correct}
                    onChange={() => setOptions(toggleCorrect(options, o.key, choose))}
                    className="size-5 accent-[#16a34a]"
                  />
                  <span
                    className={`grid size-7 place-items-center rounded-full text-sm font-bold ${
                      o.is_correct ? 'bg-ok text-white' : 'bg-banana-100 dark:bg-night-line'
                    }`}
                  >
                    {o.key}
                  </span>
                </label>
                <input
                  aria-label={`Đáp án ${o.key}`}
                  value={o.text}
                  onChange={(e) => setOptions(options.map((x) => (x.key === o.key ? { ...x, text: e.target.value } : x)))}
                  className={field}
                />
                <button
                  type="button"
                  onClick={() => setOptions(removeOption(options, o.key))}
                  disabled={options.length <= 2}
                  className="rounded-lg px-2 py-1 text-slate-400 hover:bg-red-50 hover:text-bad disabled:opacity-30"
                  aria-label={`Xoá đáp án ${o.key}`}
                >
                  ✕
                </button>
              </div>
            ))}
            {options.length < 6 && (
              <button
                type="button"
                onClick={() => setOptions(addOption(options))}
                className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100"
              >
                + Thêm đáp án
              </button>
            )}
          </fieldset>

          {q.figure_path && (
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="size-5 accent-minion-500" checked={keepFigure} onChange={(e) => setKeepFigure(e.target.checked)} />
                Hiện hình đã cắt cho người học
              </label>
              {keepFigure && figure && (
                <button type="button" onClick={() => setZoom(figure)} className="block cursor-zoom-in">
                  <img src={figure} alt="Hình đã cắt" className="max-h-40 rounded-lg border border-banana-200 dark:border-night-line" />
                </button>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="q-explain" className="block text-sm font-semibold">
              Giải thích <span className="font-normal text-slate-500">(không bắt buộc)</span>
            </label>
            <textarea id="q-explain" rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} className={field} />
          </div>

          {problems.length > 0 && (
            <Alert tone="info">
              Chưa duyệt được: {problems.join(' ')}
            </Alert>
          )}
          {save.error && <Alert tone="error">{save.error.message}</Alert>}
          {saved && <Alert tone="success">{saved}</Alert>}

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => save.mutate(true)} disabled={problems.length > 0 || save.isPending}>
              {save.isPending ? 'Đang lưu…' : 'Lưu & duyệt (Ctrl+Enter)'}
            </Button>
            <Button variant="ghost" onClick={() => save.mutate(false)} disabled={save.isPending}>
              Lưu nháp
            </Button>
            {nextId && (
              <Button variant="ghost" className="ml-auto" onClick={() => go(nextId)}>
                Bỏ qua →
              </Button>
            )}
          </div>
        </Card>
      </div>

      {zoom && <Lightbox src={zoom} alt="Ảnh phóng to" onClose={() => setZoom(null)} />}
    </div>
  )
}
