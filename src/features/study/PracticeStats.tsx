import { useState, type ReactNode } from 'react'
import { Button, ButtonLink, Card } from '../../components/ui'
import {
  label,
  practiceSummary,
  restartQuestions,
  sessionStats,
  type PracticeState,
  type QuizQuestion,
} from '../../lib/quiz/session'
import { formatDuration } from '../../lib/quiz/stopwatch'

type Stats = ReturnType<typeof sessionStats>
export type RestartChoice = 'all' | 'wrong'

const seconds = (s: number) => (s >= 60 ? formatDuration(s) : `${Math.round(s)} giây`)

function Tile({ title, value, note, tone = '' }: { title: string; value: ReactNode; note?: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-banana-50 px-3 py-2 dark:bg-night">
      <p className="truncate text-xs font-semibold text-slate-500">{title}</p>
      <p className={`text-lg font-extrabold tabular-nums ${tone}`}>{value}</p>
      {note && <p className="text-[11px] leading-tight text-slate-500">{note}</p>}
    </div>
  )
}

/** Numbers of the current round while practising (question-grid panel). */
export function LiveStats({ state, stats }: { state: PracticeState; stats: Stats }) {
  const s = practiceSummary(state)
  return (
    <div className="mb-3 space-y-2">
      <div className="grid grid-cols-4 gap-2">
        <Tile title="Đúng" value={s.correct} tone="text-ok" />
        <Tile title="Sai" value={s.wrong} tone="text-bad" />
        <Tile title="Tỉ lệ" value={s.answered ? `${s.accuracy}%` : '–'} />
        <Tile title="Chuỗi" value={stats.streak} note={stats.bestStreak > stats.streak ? `kỷ lục ${stats.bestStreak}` : undefined} />
      </div>
      {state.round > 1 && (
        <p className="text-xs text-slate-500">
          Lượt {state.round} · cả phiên: {stats.attempts} lần trả lời, đúng {stats.accuracy}% · đã thuộc {stats.mastered}/{stats.unique} câu
        </p>
      )}
    </div>
  )
}

/** Choose what to do again in the same session: every question or only the wrong ones, shuffled or not. */
export function RestartPanel({
  state,
  defaultChoice,
  onRestart,
}: {
  state: PracticeState
  defaultChoice: RestartChoice
  onRestart: (choice: RestartChoice, shuffleOrder: boolean) => void
}) {
  const wrong = restartQuestions(state, 'wrong', false).length
  const [choice, setChoice] = useState<RestartChoice>(wrong > 0 ? defaultChoice : 'all')
  const [shuffleOrder, setShuffleOrder] = useState(true)
  const nextRound = practiceSummary(state).answered > 0 ? state.round + 1 : state.round
  const option = (id: RestartChoice, title: string, count: number) => (
    <button
      type="button"
      onClick={() => setChoice(id)}
      disabled={count === 0}
      aria-pressed={choice === id}
      className={`rounded-xl border-2 px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${
        choice === id
          ? 'border-minion-500 bg-minion-50 dark:bg-minion-700/20'
          : 'border-banana-200 bg-white hover:border-minion-500 active:border-minion-500 dark:border-night-line dark:bg-night-card'
      }`}
    >
      <span className="block font-bold">{title}</span>
      <span className="block text-xs text-slate-500">{count} câu</span>
    </button>
  )
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {option('all', 'Tất cả', state.all.length)}
        {option('wrong', 'Chỉ câu sai', wrong)}
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-minion-500" checked={shuffleOrder} onChange={(e) => setShuffleOrder(e.target.checked)} />
        Xáo lại thứ tự câu
      </label>
      <Button className="w-full" onClick={() => onRestart(choice, shuffleOrder)}>
        🔁 Bắt đầu lượt {nextRound}
      </Button>
    </div>
  )
}

/** End of a round: how it went, how the rounds compare, and doing it again in the same session. */
export function PracticeSummary({
  subject,
  state,
  stats,
  totalSeconds,
  onRestart,
  onNewRun,
}: {
  subject: string
  state: PracticeState
  stats: Stats
  totalSeconds: number
  onRestart: (choice: RestartChoice, shuffleOrder: boolean) => void
  onNewRun: () => void
}) {
  const s = practiceSummary(state)
  const round = stats.rounds.at(-1)
  const letters = (q: QuizQuestion, keys: string[]) => keys.map((k) => label(q.options.findIndex((o) => o.key === k))).join(', ') || '—'

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="text-center">
        <p className="text-5xl" aria-hidden>
          {s.accuracy >= 80 ? '🏆' : s.accuracy >= 50 ? '💪' : '🍌'}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold">{state.round > 1 ? `Xong lượt ${state.round}!` : 'Xong phiên ôn!'}</h1>
        <p className="mt-1 text-lg">
          Đúng <b className="text-ok">{s.correct}</b>/{s.answered} câu ({s.accuracy}%)
        </p>
        <p className="text-slate-600 dark:text-slate-400">Thời gian ôn cả phiên: {seconds(totalSeconds)}</p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Thống kê</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile title="Tỉ lệ đúng" value={`${s.accuracy}%`} note={`${s.correct}/${s.answered} câu đã làm`} />
          <Tile title="Chuỗi đúng dài nhất" value={stats.bestStreak} note="câu liên tiếp" />
          <Tile
            title="Trung bình mỗi câu"
            value={round && round.answered ? seconds(round.seconds / round.answered) : '–'}
            note={round ? `lượt này ${seconds(round.seconds)}` : undefined}
          />
          <Tile title="Đã thuộc" value={`${stats.mastered}/${stats.unique}`} note="lần trả lời gần nhất đúng" />
        </div>
        {s.answered < s.total && <p className="text-xs text-slate-500">Lượt này còn {s.total - s.answered} câu chưa làm.</p>}
        {stats.rounds.length > 1 && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Cả phiên: {stats.rounds.length} lượt, {stats.attempts} lần trả lời, đúng {stats.accuracy}%.
          </p>
        )}
      </Card>

      {stats.rounds.length > 1 && (
        <Card className="p-0">
          <h2 className="px-5 pt-4 font-bold">Các lượt trong phiên</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="px-5 py-1.5 font-semibold">Lượt</th>
                <th className="py-1.5 pr-4 font-semibold">Đúng</th>
                <th className="py-1.5 font-semibold">Tỉ lệ</th>
                <th className="px-5 py-1.5 text-right font-semibold">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-banana-100 dark:divide-night-line">
              {stats.rounds.map((r, i) => {
                const pct = Math.round((r.correct / r.answered) * 100)
                const prev = stats.rounds[i - 1]
                // Only rounds over the same questions compare fairly (not "all" vs "only the wrong ones")
                const diff = prev && prev.total === r.total ? pct - Math.round((prev.correct / prev.answered) * 100) : 0
                return (
                  <tr key={r.round} className={r.round === state.round ? 'font-semibold' : ''}>
                    <td className="px-5 py-2">{r.round}</td>
                    <td className="py-2 pr-4 tabular-nums">
                      {r.correct}/{r.answered}
                      {r.total !== stats.unique && <span className="ml-1 text-xs text-slate-500">(câu sai)</span>}
                    </td>
                    <td className="py-2 tabular-nums">
                      {pct}%
                      {diff !== 0 && (
                        <span className={`ml-1.5 text-xs ${diff > 0 ? 'text-ok' : 'text-bad'}`}>
                          {diff > 0 ? '▲' : '▼'}
                          {Math.abs(diff)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums">{seconds(r.seconds)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Card className="space-y-3">
        <div>
          <h2 className="font-bold">Làm lại trong phiên này</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Lặp lại đến khi thuộc. Mọi lượt đều được lưu vào lịch sử và thống kê.</p>
        </div>
        <RestartPanel state={state} defaultChoice="wrong" onRestart={onRestart} />
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={onNewRun}>
            Luyện bộ khác
          </Button>
          <ButtonLink to={`/s/${subject}`} variant="ghost">
            Về trang môn
          </ButtonLink>
        </div>
      </Card>

      {stats.hard.length > 0 && (
        <Card>
          <h2 className="font-bold">Câu sai nhiều lần</h2>
          <ul className="mt-2 divide-y divide-banana-100 dark:divide-night-line">
            {stats.hard.map(({ question: q, misses }) => (
              <li key={q.id} className="flex gap-3 py-3 text-sm">
                <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-bad dark:bg-red-950/40">sai {misses} lần</span>
                <span>
                  <span className="font-semibold">{q.text.split('\n')[0]}</span>
                  <span className="mt-1 block">
                    Đáp án <b className="text-ok">{letters(q, q.answers)}</b>:{' '}
                    {q.options.filter((o) => q.answers.includes(o.key)).map((o) => o.text).join(' / ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {s.wrongQuestions.length > 0 && (
        <Card>
          <h2 className="font-bold">Các câu sai {state.round > 1 ? `ở lượt ${state.round}` : ''}</h2>
          <ul className="mt-2 divide-y divide-banana-100 dark:divide-night-line">
            {s.wrongQuestions.map((q) => (
              <li key={q.id} className="py-3 text-sm">
                <p className="font-semibold">{q.text.split('\n')[0]}</p>
                <p className="mt-1">
                  Bạn chọn <b className="text-bad">{letters(q, state.results[q.id].chosen)}</b> · Đáp án{' '}
                  <b className="text-ok">{letters(q, q.answers)}</b>: {q.options.filter((o) => q.answers.includes(o.key)).map((o) => o.text).join(' / ')}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
