import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Alert } from '../../components/form'
import { Sheet } from '../../components/Sheet'
import { Toast } from '../../components/Toast'
import { Button, ButtonLink, Card } from '../../components/ui'
import {
  initialPractice,
  label,
  pickSource,
  practiceReducer,
  practiceSummary,
  prepare,
  type QuizQuestion,
  type Source,
} from '../../lib/quiz/session'
import { formatClock, formatDuration } from '../../lib/quiz/stopwatch'
import { useStopwatch } from '../../lib/quiz/useStopwatch'
import { loadPracticePool, recordAnswer, reportQuestion, saveSession, startSession } from './api'
import { QuestionGrid, type GridCell } from './QuestionGrid'
import { QuestionView } from './QuestionView'
import { ProgressBar } from './SubjectCard'
import { useQuestionPager } from './useQuestionPager'

const SOURCES: Record<Source, string> = {
  bank: 'Ngân hàng câu',
  wrong: 'Ôn câu sai',
  new: 'Câu chưa làm',
  exam: 'Theo đề',
}
const COUNTS = [10, 20, 50, 0]
const SAVE_EVERY_MS = 30_000

type Run = { sessionId: string; questions: QuizQuestion[]; source: Source }

export function PracticePage() {
  const { subject = '' } = useParams()
  const [params] = useSearchParams()
  const source = (Object.keys(SOURCES).includes(params.get('source') ?? '') ? params.get('source') : 'bank') as Source
  const examId = params.get('exam') ?? undefined
  const [run, setRun] = useState<Run | null>(null)
  const [runKey, setRunKey] = useState(0)

  const pool = useQuery({
    queryKey: ['study', 'pool', subject, source, examId],
    queryFn: () => loadPracticePool(subject, source, examId),
    staleTime: 0,
  })

  async function startRun(questions: QuizQuestion[], runSource: Source) {
    const sessionId = await startSession({
      subject,
      source: runSource,
      examId: runSource === 'exam' ? examId : undefined,
      questionIds: questions.map((q) => q.id),
    })
    setRun({ sessionId, questions, source: runSource })
    setRunKey((k) => k + 1)
  }

  if (run)
    return (
      <Runner
        key={runKey}
        subject={subject}
        run={run}
        onRetryWrong={(wrong) => startRun(wrong, 'wrong')}
        onNewRun={() => setRun(null)}
      />
    )

  const title = source === 'exam' && examId ? `Đề ${examId.split('-').slice(1).join('-')}` : SOURCES[source]
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link to={`/s/${subject}`} className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
        ← {subject}
      </Link>
      <h1 className="text-2xl font-extrabold">Luyện tập · {title}</h1>
      {pool.isPending && <p className="text-sm text-slate-500">Đang tải câu hỏi…</p>}
      {pool.error && <Alert tone="error">Không tải được câu hỏi: {pool.error.message}</Alert>}
      {pool.data && (
        <Setup
          source={source}
          available={pickSource(pool.data.questions, pool.data.stats, source)}
          onStart={(questions) => startRun(questions, source)}
          subject={subject}
        />
      )}
    </div>
  )
}

// ------------------------------------------------------------------ setup

function Setup({
  source,
  available,
  subject,
  onStart,
}: {
  source: Source
  available: QuizQuestion[]
  subject: string
  onStart: (questions: QuizQuestion[]) => Promise<void>
}) {
  const [count, setCount] = useState(source === 'exam' ? 0 : 20)
  const [shuffleQuestions, setShuffleQuestions] = useState(source !== 'exam')
  const [shuffleOptions, setShuffleOptions] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (available.length === 0)
    return (
      <Card className="space-y-2 text-center">
        <p className="text-3xl" aria-hidden>
          {source === 'wrong' ? '🎉' : '✅'}
        </p>
        <p className="font-bold">{source === 'wrong' ? 'Không còn câu sai nào!' : 'Không có câu nào trong mục này.'}</p>
        <ButtonLink to={`/s/${subject}`} variant="secondary">
          Về trang môn
        </ButtonLink>
      </Card>
    )

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onStart(prepare(available, { count, shuffleQuestions, shuffleOptions }))
    } catch (err) {
      setError(`Không bắt đầu được: ${(err as Error).message}`)
      setBusy(false)
    }
  }

  const chip = (active: boolean) =>
    `rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
      active ? 'bg-minion-500 text-white' : 'bg-banana-50 hover:bg-banana-100 dark:bg-night dark:hover:bg-night-line'
    }`

  return (
    <Card>
      <form onSubmit={submit} className="space-y-5">
        <p className="text-slate-600 dark:text-slate-400">
          Có <b className="text-ink dark:text-slate-100">{available.length}</b> câu trong mục này.
        </p>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Số câu</legend>
          <div className="flex flex-wrap gap-2">
            {COUNTS.filter((c) => c === 0 || c < available.length).map((c) => (
              <button key={c} type="button" className={chip(count === c)} onClick={() => setCount(c)} aria-pressed={count === c}>
                {c === 0 ? `Tất cả (${available.length})` : c}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-2">
          <label className="flex items-center gap-3">
            <input type="checkbox" className="size-5 accent-minion-500" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
            <span>Xáo thứ tự câu hỏi</span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-0.5 size-5 accent-minion-500" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} />
            <span>
              Xáo thứ tự đáp án
              <span className="block text-xs text-slate-500">Tắt nếu đề có đáp án kiểu "Cả A và B".</span>
            </span>
          </label>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Đang chuẩn bị…' : 'Bắt đầu ⏱'}
        </Button>
        <p className="text-center text-xs text-slate-500 pointer-coarse:hidden">
          Phím tắt: A–F hoặc 1–6 để chọn · Enter để kiểm tra / câu tiếp · ← → để chuyển câu
        </p>
      </form>
    </Card>
  )
}

// ------------------------------------------------------------------ running session

function Runner({
  subject,
  run,
  onRetryWrong,
  onNewRun,
}: {
  subject: string
  run: Run
  onRetryWrong: (wrong: QuizQuestion[]) => Promise<void>
  onNewRun: () => void
}) {
  const [state, dispatch] = useReducer(practiceReducer, run.questions, initialPractice)
  const [finished, setFinished] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [gridOpen, setGridOpen] = useState(false)
  const closeGrid = useCallback(() => setGridOpen(false), [])
  const timer = useStopwatch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const recorded = useRef(new Set<string>())
  const summary = practiceSummary(state)
  const q = state.questions[state.index]
  const result = q ? state.results[q.id] : undefined
  const pager = useQuestionPager({
    index: state.index,
    count: state.questions.length,
    goto: (index) => dispatch({ type: 'goto', index }),
    lastHint: 'Câu cuối rồi, bấm Kết thúc khi xong nhé',
    active: !finished,
  })

  // Save every checked answer once
  useEffect(() => {
    for (const question of state.questions) {
      const r = state.results[question.id]
      if (!r || recorded.current.has(question.id)) continue
      recorded.current.add(question.id)
      recordAnswer(run.sessionId, question.id, r.chosen, r.correct).catch((e: Error) =>
        setSaveError(`Chưa lưu được câu trả lời: ${e.message}`),
      )
    }
  }, [state.results, state.questions, run.sessionId])

  const persist = useCallback(
    (done: boolean) => {
      const s = practiceSummary(state)
      return saveSession(run.sessionId, timer.read() / 1000, s.correct, done).catch((e: Error) =>
        setSaveError(`Chưa lưu được thời gian ôn: ${e.message}`),
      )
    },
    [run.sessionId, state, timer],
  )

  // Study time is saved now and then, and whenever the tab is hidden
  const persistRef = useRef(persist)
  useEffect(() => {
    persistRef.current = persist
  }, [persist])
  useEffect(() => {
    if (finished) return
    const t = setInterval(() => void persistRef.current(false), SAVE_EVERY_MS)
    const onHide = () => document.hidden && void persistRef.current(false)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [finished])

  const finish = useCallback(() => {
    timer.stop()
    setFinished(true)
    void persist(true).then(() => queryClient.invalidateQueries({ queryKey: ['study'] }))
  }, [persist, queryClient, timer])

  const exit = useCallback(() => {
    void persist(false).then(() => queryClient.invalidateQueries({ queryKey: ['study'] }))
    navigate(`/s/${subject}`)
  }, [navigate, persist, queryClient, subject])

  // Keyboard: A-F / 1-6 pick, Enter check or next, arrows move
  useEffect(() => {
    if (finished) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey || !q) return
      const k = e.key.toUpperCase()
      const pos = /^[A-F]$/.test(k) ? k.charCodeAt(0) - 65 : /^[1-6]$/.test(k) ? Number(k) - 1 : -1
      if (pos >= 0 && pos < q.options.length) {
        e.preventDefault()
        dispatch({ type: 'pick', key: q.options[pos].key })
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (!state.results[q.id]) dispatch({ type: 'check' })
        else if (state.index < state.questions.length - 1) dispatch({ type: 'next' })
        else if (summary.finished) finish()
      } else if (e.key === 'ArrowRight') dispatch({ type: 'next' })
      else if (e.key === 'ArrowLeft') dispatch({ type: 'prev' })
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [finished, q, state.results, state.index, state.questions.length, summary.finished, finish])

  if (finished)
    return (
      <Summary
        subject={subject}
        summary={summary}
        seconds={timer.read() / 1000}
        results={state.results}
        onRetryWrong={() => onRetryWrong(summary.wrongQuestions)}
        onNewRun={onNewRun}
      />
    )

  const picks = state.picks[q.id] ?? []
  const isLast = state.index === state.questions.length - 1
  const needsCheck = !result && q.choose > 1
  const confirmFinish = () =>
    (summary.finished || window.confirm(`Còn ${summary.total - summary.answered} câu chưa làm. Kết thúc phiên?`)) && finish()
  const cells: GridCell[] = state.questions.map((item, i) => {
    const r = state.results[item.id]
    return {
      id: item.id,
      tone: r ? (r.correct ? 'bg-ok text-white' : 'bg-bad text-white') : 'bg-banana-100 dark:bg-night-line',
      label: `Câu ${i + 1}${r ? (r.correct ? ', đúng' : ', sai') : ''}`,
    }
  })
  const finishEarly = !summary.finished && summary.answered > 0 && (
    <button
      type="button"
      onClick={() => window.confirm('Kết thúc phiên ôn bây giờ?') && finish()}
      className="mt-3 py-1 text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100"
    >
      Kết thúc sớm
    </button>
  )

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Sticky session bar: exit, title, study clock, progress (phones: the count opens the question grid) */}
      <div className="sticky top-0 z-[5] -mx-4 space-y-2 bg-banana-50/95 px-4 py-2 backdrop-blur sm:top-[57px] dark:bg-night/95">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => (summary.answered === 0 || window.confirm('Dừng phiên ôn này? Các câu đã làm vẫn được lưu.')) && exit()}
            className="-ml-1 grid size-10 shrink-0 place-items-center rounded-lg text-lg font-bold hover:bg-banana-100 active:bg-banana-100 dark:hover:bg-night-line"
            aria-label="Thoát phiên ôn"
          >
            ✕
          </button>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">
            {subject} · {SOURCES[run.source]}
          </p>
          <span className="shrink-0 rounded-lg bg-minion-500 px-2.5 py-1 font-mono text-sm font-bold text-white" title="Thời gian ôn của phiên này">
            ⏱ {formatClock(timer.elapsedMs)}
          </span>
          <button
            type="button"
            onClick={() => setGridOpen(true)}
            className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-sm font-semibold tabular-nums shadow-sm active:bg-banana-100 sm:hidden dark:bg-night-card"
            aria-label={`Đã làm ${summary.answered}/${summary.total} câu, mở danh sách câu`}
          >
            {summary.answered}/{summary.total} ▦
          </button>
          <span className="hidden text-sm font-semibold tabular-nums sm:inline">
            {summary.answered}/{summary.total}
          </span>
        </div>
        <ProgressBar value={summary.answered} max={summary.total} />
      </div>

      {saveError && <Alert tone="error">{saveError}</Alert>}

      <Card className="touch-pan-y touch-pinch-zoom space-y-4 p-4 sm:p-5" {...pager.swipe.handlers}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-ink dark:text-slate-100">
            Câu {state.index + 1}/{state.questions.length}
          </span>
          <span>
            · {q.examName} #{q.number}
          </span>
          <span className={q.choose > 1 ? 'rounded-full bg-banana-300 px-2 py-0.5 text-xs font-bold text-ink' : ''}>
            · Chọn {q.choose} đáp án
          </span>
          <span className="ml-auto">
            <ReportButton questionId={q.id} key={q.id} />
          </span>
        </div>

        <div className={pager.swipe.className} style={pager.swipe.style}>
          <div key={q.id} className={pager.enterClass}>
            <QuestionView question={q} picks={picks} result={result} onPick={(key) => dispatch({ type: 'pick', key })} />
          </div>
        </div>

        {/* Stays at the bottom of the screen while the question is longer than the screen */}
        <div
          className="sticky bottom-0 z-[4] -mx-4 -mb-4 space-y-2 rounded-b-2xl border-t border-banana-100 bg-white/95 px-4 pt-3
            pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-5 sm:-mb-5 sm:px-5 sm:pb-5 dark:border-night-line dark:bg-night-card/95"
        >
          {result && (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${result.correct ? 'bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-200' : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'}`}
            >
              {result.correct
                ? '✓ Chính xác!'
                : `✗ Chưa đúng. Đáp án: ${q.answers.map((a) => label(q.options.findIndex((o) => o.key === a))).join(', ')}`}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => dispatch({ type: 'prev' })}
              disabled={state.index === 0}
              className="shrink-0 px-3.5"
              aria-label="Câu trước"
            >
              ←<span className="hidden sm:inline">Trước</span>
            </Button>
            {needsCheck && (
              <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => dispatch({ type: 'check' })} disabled={picks.length === 0}>
                Kiểm tra ({picks.length}/{q.choose})
              </Button>
            )}
            {!isLast && needsCheck && (
              <Button variant="ghost" className="shrink-0 px-3.5" onClick={() => dispatch({ type: 'next' })} aria-label="Bỏ qua, sang câu tiếp">
                →
              </Button>
            )}
            {!isLast && !needsCheck && (
              <Button variant={result ? 'primary' : 'ghost'} className="flex-1 whitespace-nowrap" onClick={() => dispatch({ type: 'next' })}>
                {result ? 'Câu tiếp →' : 'Bỏ qua →'}
              </Button>
            )}
            {isLast && (
              <Button className={`whitespace-nowrap ${needsCheck ? 'shrink-0' : 'flex-1'}`} onClick={confirmFinish}>
                Kết thúc
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Jump to any question; colours show what has been answered (phones: in a sheet from the count) */}
      <Card className="hidden p-3 sm:block">
        <QuestionGrid cells={cells} current={state.index} onGoto={(index) => dispatch({ type: 'goto', index })} />
        {finishEarly}
      </Card>

      {gridOpen && (
        <Sheet title={`Đã làm ${summary.answered}/${summary.total} câu`} onClose={closeGrid}>
          <QuestionGrid
            large
            cells={cells}
            current={state.index}
            onGoto={(index) => {
              dispatch({ type: 'goto', index })
              closeGrid()
            }}
          />
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>■ xanh: đúng</span>
            <span>■ đỏ: sai</span>
            <span>□ vàng: chưa làm</span>
          </p>
          {finishEarly}
        </Sheet>
      )}

      <Toast text={pager.toast} />
    </div>
  )
}

// ------------------------------------------------------------------ report a question

function ReportButton({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  async function send(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      await reportQuestion(questionId, text.trim())
      setState('sent')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') return <span className="text-xs font-semibold text-ok">✓ Đã gửi báo lỗi</span>
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-my-1 rounded-full px-2.5 py-1.5 text-xs font-semibold hover:text-bad active:bg-banana-100 dark:active:bg-night-line"
      >
        ⚑ Báo lỗi
      </button>
    )
  return (
    <form data-no-swipe onSubmit={send} className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-md space-y-2 rounded-2xl border border-banana-200 bg-white p-4 shadow-xl dark:border-night-line dark:bg-night-card">
      <label htmlFor="report-text" className="block font-bold text-ink dark:text-slate-100">
        Câu này có gì sai?
      </label>
      <textarea
        id="report-text"
        required
        maxLength={1000}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ví dụ: đáp án đúng phải là C, đề bị thiếu chữ…"
        className="w-full rounded-xl border border-banana-200 px-3 py-2 text-base text-ink sm:text-sm focus:border-minion-500 focus:outline-none dark:border-night-line dark:bg-night dark:text-slate-100"
      />
      {state === 'error' && <p className="text-sm text-bad">Gửi không được, thử lại nhé.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="px-3 py-1.5 text-sm" onClick={() => setOpen(false)}>
          Huỷ
        </Button>
        <Button type="submit" className="px-3 py-1.5 text-sm" disabled={state === 'sending' || !text.trim()}>
          Gửi
        </Button>
      </div>
    </form>
  )
}

// ------------------------------------------------------------------ summary

function Summary({
  subject,
  summary,
  seconds,
  results,
  onRetryWrong,
  onNewRun,
}: {
  subject: string
  summary: ReturnType<typeof practiceSummary>
  seconds: number
  results: Record<string, { chosen: string[] }>
  onRetryWrong: () => Promise<void>
  onNewRun: () => void
}) {
  const [busy, setBusy] = useState(false)
  const pct = summary.answered ? Math.round((summary.correct / summary.answered) * 100) : 0
  const letters = (q: QuizQuestion, keys: string[]) =>
    keys.map((k) => label(q.options.findIndex((o) => o.key === k))).join(', ') || '—'

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="text-center">
        <p className="text-5xl" aria-hidden>
          {pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🍌'}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold">Xong phiên ôn!</h1>
        <p className="mt-1 text-lg">
          Đúng <b className="text-ok">{summary.correct}</b>/{summary.answered} câu ({pct}%)
        </p>
        <p className="text-slate-600 dark:text-slate-400">Thời gian ôn: {seconds >= 60 ? formatDuration(seconds) : `${Math.round(seconds)} giây`}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {summary.wrong > 0 && (
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                await onRetryWrong()
              }}
            >
              🔁 Làm lại {summary.wrong} câu sai
            </Button>
          )}
          <Button variant="secondary" onClick={onNewRun}>
            Luyện tiếp
          </Button>
          <ButtonLink to={`/s/${subject}`} variant="ghost">
            Về trang môn
          </ButtonLink>
        </div>
      </Card>

      {summary.wrongQuestions.length > 0 && (
        <Card>
          <h2 className="font-bold">Các câu sai</h2>
          <ul className="mt-2 divide-y divide-banana-100 dark:divide-night-line">
            {summary.wrongQuestions.map((q) => (
              <li key={q.id} className="py-3 text-sm">
                <p className="font-semibold">{q.text.split('\n')[0]}</p>
                <p className="mt-1">
                  Bạn chọn <b className="text-bad">{letters(q, results[q.id].chosen)}</b> · Đáp án{' '}
                  <b className="text-ok">{letters(q, q.answers)}</b>:{' '}
                  {q.options.filter((o) => q.answers.includes(o.key)).map((o) => o.text).join(' / ')}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
