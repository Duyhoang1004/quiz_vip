import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '../../components/form'
import { Button, Card } from '../../components/ui'
import {
  gradeMock,
  initialMock,
  isAnswered,
  loadSavedMock,
  MOCK_LIMIT_MS,
  MOCK_SIZE,
  MOCK_WARN_MS,
  mockReducer,
  mockStorageKey,
  type SavedMock,
} from '../../lib/quiz/mock'
import { sample } from '../../lib/quiz/random'
import { formatClock, remainingMs } from '../../lib/quiz/stopwatch'
import { loadPracticePool, recordAnswers, saveSession, startSession } from './api'
import { QuestionView } from './QuestionView'

export function MockPage() {
  const { subject = '' } = useParams()
  const [saved, setSaved] = useState<SavedMock | null>(() => loadSavedMock(subject))
  const [running, setRunning] = useState<SavedMock | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const savedLeft = saved ? remainingMs(saved.startedAt, MOCK_LIMIT_MS, openedAt) : 0

  async function start() {
    setBusy(true)
    setError('')
    try {
      const pool = await loadPracticePool(subject, 'bank')
      if (pool.questions.length === 0) throw new Error('Môn này chưa có câu hỏi nào có đáp án.')
      // Random questions in random order; option order is kept (some options say "Both A and B")
      const questions = sample(pool.questions, MOCK_SIZE)
      const sessionId = await startSession({
        subject,
        source: 'mock',
        questionIds: questions.map((q) => q.id),
        timeLimitSeconds: MOCK_LIMIT_MS / 1000,
      })
      const fresh: SavedMock = { sessionId, subject, startedAt: Date.now(), state: initialMock(questions) }
      localStorage.setItem(mockStorageKey(subject), JSON.stringify(fresh))
      setRunning(fresh)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  if (running) return <MockRunner exam={running} />

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link to={`/s/${subject}`} className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
        ← {subject}
      </Link>
      <h1 className="text-2xl font-extrabold">🎯 Thi thử {subject}</h1>

      {saved && (
        <Card className="space-y-3 border-minion-500">
          <p className="font-bold">Bạn có một bài thi đang làm dở</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Đã làm {Object.values(saved.state.picks).filter((p) => p.length).length}/{saved.state.questions.length} câu ·{' '}
            {savedLeft > 0 ? `còn ${formatClock(savedLeft).slice(3)}` : 'đã hết giờ, sẽ được nộp ngay'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setRunning(saved)}>Làm tiếp</Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!window.confirm('Bỏ bài đang làm dở và thi bài mới?')) return
                localStorage.removeItem(mockStorageKey(subject))
                setSaved(null)
              }}
            >
              Bỏ bài này
            </Button>
          </div>
        </Card>
      )}

      {!saved && (
        <Card className="space-y-4">
          <ul className="space-y-2 text-sm">
            <li>📝 {MOCK_SIZE} câu ngẫu nhiên từ ngân hàng câu của môn (môn ít hơn thì lấy hết).</li>
            <li>⏳ {MOCK_LIMIT_MS / 60000} phút. Đồng hồ vẫn chạy khi bạn rời trang, hết giờ bài tự nộp.</li>
            <li>🙈 Không báo đúng sai cho đến khi nộp bài.</li>
            <li>⚑ Đánh dấu câu muốn xem lại, chuyển câu bằng lưới số câu.</li>
            <li>💾 Lỡ tải lại trang thì vẫn làm tiếp được.</li>
          </ul>
          {error && <Alert tone="error">{error}</Alert>}
          <Button className="w-full" onClick={start} disabled={busy}>
            {busy ? 'Đang chuẩn bị đề…' : 'Bắt đầu thi'}
          </Button>
        </Card>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ the exam

function MockRunner({ exam }: { exam: SavedMock }) {
  const [state, dispatch] = useReducer(mockReducer, exam.state)
  const [now, setNow] = useState(() => Date.now())
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submitted = useRef(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const remaining = remainingMs(exam.startedAt, MOCK_LIMIT_MS, now)
  const answered = state.questions.filter((q) => isAnswered(state, q.id)).length
  const q = state.questions[state.index]

  // Keep the exam in the browser after every change
  useEffect(() => {
    localStorage.setItem(mockStorageKey(exam.subject), JSON.stringify({ ...exam, state }))
  }, [exam, state])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const submit = useCallback(async () => {
    if (submitted.current) return
    submitted.current = true
    setSubmitting(true)
    setError('')
    try {
      const result = gradeMock(state)
      await recordAnswers(
        exam.sessionId,
        result.graded
          .filter((g) => g.answered)
          .map((g) => ({ questionId: g.question.id, chosen: g.chosen, correct: g.correct, flagged: g.flagged })),
      )
      const usedMs = Math.min(Date.now() - exam.startedAt, MOCK_LIMIT_MS)
      await saveSession(exam.sessionId, usedMs / 1000, result.correct, true)
      localStorage.removeItem(mockStorageKey(exam.subject))
      await queryClient.invalidateQueries({ queryKey: ['study'] })
      navigate(`/result/${exam.sessionId}`, { replace: true })
    } catch (e) {
      submitted.current = false
      setSubmitting(false)
      setError(`Nộp bài chưa được: ${(e as Error).message}. Bài vẫn được giữ trên máy, bấm Nộp lại.`)
    }
  }, [exam, navigate, queryClient, state])

  // Time is up: hand the paper in
  useEffect(() => {
    if (remaining === 0 && !submitted.current) void submit()
  }, [remaining, submit])

  // Keyboard: A-F / 1-6 pick, arrows move, F flags
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q || (e.target as HTMLElement).closest('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toUpperCase()
      const pos = /^[A-E]$/.test(k) ? k.charCodeAt(0) - 65 : /^[1-6]$/.test(k) ? Number(k) - 1 : -1
      if (pos >= 0 && pos < q.options.length) dispatch({ type: 'pick', key: q.options[pos].key })
      else if (k === 'F') dispatch({ type: 'flag' })
      else if (e.key === 'ArrowRight') dispatch({ type: 'next' })
      else if (e.key === 'ArrowLeft') dispatch({ type: 'prev' })
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [q])

  function confirmSubmit() {
    const left = state.questions.length - answered
    if (window.confirm(left ? `Còn ${left} câu chưa làm. Nộp bài luôn?` : 'Nộp bài?')) void submit()
  }

  const warn = remaining <= MOCK_WARN_MS
  const flagged = state.flags.includes(q.id)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="sticky top-[60px] z-[5] -mx-4 flex items-center gap-3 bg-banana-50/95 px-4 py-2 backdrop-blur dark:bg-night/95">
        <Link
          to={`/s/${exam.subject}`}
          className="rounded-lg px-2 py-1 text-sm font-semibold hover:bg-banana-100 dark:hover:bg-night-line"
          title="Bài vẫn được giữ, quay lại để làm tiếp (đồng hồ vẫn chạy)"
        >
          ← Thoát
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{exam.subject} · Thi thử</p>
        <span
          className={`rounded-lg px-2.5 py-1 font-mono text-sm font-bold text-white ${warn ? 'animate-pulse bg-bad' : 'bg-minion-500'}`}
          role="timer"
          aria-label="Thời gian còn lại"
        >
          ⏳ {formatClock(remaining).slice(3)}
        </span>
        <span className="text-sm font-semibold tabular-nums">
          {answered}/{state.questions.length}
        </span>
        <Button className="px-3 py-1.5 text-sm" onClick={confirmSubmit} disabled={submitting}>
          {submitting ? 'Đang nộp…' : 'Nộp bài'}
        </Button>
      </div>

      {error && (
        <Alert tone="error">
          {error}{' '}
          <button type="button" className="font-bold underline" onClick={() => void submit()}>
            Nộp lại
          </button>
        </Alert>
      )}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-ink dark:text-slate-100">
            Câu {state.index + 1}/{state.questions.length}
          </span>
          <span className={q.choose > 1 ? 'rounded-full bg-banana-300 px-2 py-0.5 text-xs font-bold text-ink' : ''}>
            · Chọn {q.choose} đáp án
          </span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'flag' })}
            aria-pressed={flagged}
            className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${
              flagged ? 'bg-banana-400 text-ink' : 'bg-banana-50 hover:bg-banana-100 dark:bg-night dark:hover:bg-night-line'
            }`}
          >
            ⚑ {flagged ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}
          </button>
        </div>

        <QuestionView key={q.id} question={q} picks={state.picks[q.id] ?? []} onPick={(key) => dispatch({ type: 'pick', key })} />

        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => dispatch({ type: 'prev' })} disabled={state.index === 0}>
            ← Trước
          </Button>
          {state.index < state.questions.length - 1 ? (
            <Button className="ml-auto" variant={isAnswered(state, q.id) ? 'primary' : 'ghost'} onClick={() => dispatch({ type: 'next' })}>
              Câu tiếp →
            </Button>
          ) : (
            <Button className="ml-auto" onClick={confirmSubmit} disabled={submitting}>
              Nộp bài
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-3">
        <div className="flex flex-wrap gap-1.5">
          {state.questions.map((item, i) => {
            const done = isAnswered(state, item.id)
            const flag = state.flags.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => dispatch({ type: 'goto', index: i })}
                aria-label={`Câu ${i + 1}${done ? ', đã làm' : ''}${flag ? ', đã đánh dấu' : ''}`}
                aria-current={i === state.index}
                className={`relative size-8 rounded-lg text-xs font-bold ${
                  done ? 'bg-minion-500 text-white' : 'bg-banana-100 dark:bg-night-line'
                } ${i === state.index ? 'ring-2 ring-banana-500 ring-offset-2 dark:ring-offset-night-card' : ''}`}
              >
                {i + 1}
                {flag && <span className="absolute -right-1 -top-1 text-[10px]">⚑</span>}
              </button>
            )
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>■ xanh: đã làm</span>
          <span>□ vàng: chưa làm</span>
          <span>⚑ đánh dấu</span>
          <span>Phím: A–E/1–6 chọn · F đánh dấu · ← →</span>
        </p>
      </Card>
    </div>
  )
}
