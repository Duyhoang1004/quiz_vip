import { useState } from 'react'
import { Lightbox } from '../../components/Lightbox'
import { displayLetters, type AnswerCheck } from '../../lib/quiz/explain'
import { label, type QuizQuestion, type Result } from '../../lib/quiz/session'

type Props = {
  question: QuizQuestion
  /** Picks not yet checked */
  picks: string[]
  /** Set once the answer is checked: colours right/wrong and unlocks the original image */
  result?: Result
  /** Mock exam: keep the answer hidden even after picking */
  hideResult?: boolean
  onPick: (key: string) => void
}

/** One question: text, figure, options. Shared by practice and the mock exam. */
export function QuestionView({ question: q, picks, result, hideResult, onPick }: Props) {
  const [zoom, setZoom] = useState<'figure' | 'source' | null>(null)
  const [showSource, setShowSource] = useState(false)
  const revealed = !!result && !hideResult
  const chosen = result?.chosen ?? picks

  return (
    <div className="space-y-4">
      <p className="whitespace-pre-line text-lg font-semibold leading-relaxed">{q.text}</p>

      {q.figureUrl && (
        <button
          type="button"
          onClick={() => setZoom('figure')}
          className="block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-banana-200 bg-white dark:border-night-line"
          aria-label="Phóng to hình"
        >
          <img src={q.figureUrl} alt="Hình của câu hỏi" className="mx-auto max-h-64 w-auto object-contain sm:max-h-96" loading="lazy" />
        </button>
      )}

      <ul className="space-y-2.5">
        {q.options.map((o, i) => {
          const isPicked = chosen.includes(o.key)
          const isAnswer = q.answers.includes(o.key)
          const note = revealed ? q.explanation?.options[o.key] : undefined
          let tone =
            'border-banana-200 bg-white hover:border-minion-500 hover:bg-minion-50 active:border-minion-500 active:bg-minion-50 dark:border-night-line dark:bg-night-card dark:hover:bg-night-line dark:active:bg-night-line'
          let mark = ''
          if (revealed) {
            if (isAnswer) {
              tone = 'border-ok bg-green-50 dark:bg-green-950/40'
              mark = '✓'
            } else if (isPicked) {
              tone = 'border-bad bg-red-50 dark:bg-red-950/40'
              mark = '✗'
            } else tone = 'border-banana-100 bg-white opacity-60 dark:border-night-line dark:bg-night-card'
          } else if (isPicked) {
            tone = 'border-minion-500 bg-minion-50 ring-2 ring-minion-500/30 dark:bg-minion-700/20'
          }
          return (
            <li key={o.key}>
              <button
                type="button"
                disabled={!!result && !hideResult}
                onClick={() => onPick(o.key)}
                aria-pressed={isPicked}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition-[color,background-color,border-color,scale] active:scale-[0.99] disabled:cursor-default disabled:active:scale-100 sm:px-4 ${tone}`}
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    revealed && isAnswer
                      ? 'bg-ok text-white'
                      : revealed && isPicked
                        ? 'bg-bad text-white'
                        : isPicked
                          ? 'bg-minion-500 text-white'
                          : 'bg-banana-100 text-ink dark:bg-night-line dark:text-slate-100'
                  }`}
                >
                  {label(i)}
                </span>
                <span className="flex-1 pt-0.5">
                  {o.text}
                  {note && (
                    <span className="mt-1 block text-sm leading-snug text-slate-600 dark:text-slate-300">{note.text}</span>
                  )}
                </span>
                {mark && (
                  <span className={`pt-0.5 text-lg font-bold ${mark === '✓' ? 'text-ok' : 'text-bad'}`} aria-label={mark === '✓' ? 'đáp án đúng' : 'bạn chọn sai'}>
                    {mark}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {revealed && <ExplanationBox question={q} />}

      {revealed && q.sourceUrl && (
        <div>
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100"
          >
            {showSource ? 'Ẩn ảnh gốc' : 'Xem ảnh gốc của đề'}
          </button>
          {showSource && (
            <button type="button" onClick={() => setZoom('source')} className="mt-2 block w-full cursor-zoom-in" aria-label="Phóng to ảnh gốc">
              <img src={q.sourceUrl} alt="Ảnh gốc của câu hỏi" className="w-full rounded-xl border border-banana-200 dark:border-night-line" loading="lazy" />
            </button>
          )}
        </div>
      )}

      {zoom && (
        <Lightbox
          src={(zoom === 'figure' ? q.figureUrl : q.sourceUrl)!}
          alt={zoom === 'figure' ? 'Hình của câu hỏi' : 'Ảnh gốc'}
          onClose={() => setZoom(null)}
        />
      )}
    </div>
  )
}

function checkLine(check: AnswerCheck, q: QuizQuestion): { icon: string; text: string } {
  switch (check.status) {
    case 'confirmed':
      return { icon: '✅', text: 'Đáp án đã được đối chiếu với tài liệu khóa học.' }
    case 'added':
      return { icon: '🆕', text: 'Ảnh đề gốc không có đáp án; đáp án này được bổ sung từ tài liệu khóa học (NotebookLM).' }
    case 'corrected':
      return {
        icon: '✏️',
        text: `Đáp án đã được sửa sau khi đối chiếu tài liệu (ảnh đề gốc ghi ${displayLetters(check.originalAnswers, q.options).join(', ')}).`,
      }
    case 'kept':
      return { icon: '☑️', text: 'Đáp án theo ảnh đề gốc, đã đối chiếu lại với tài liệu.' }
  }
}

/** After the answer is shown: how it was checked, a quote from the course, the admin's note. */
function ExplanationBox({ question: q }: { question: QuizQuestion }) {
  const quote = q.explanation?.quote
  const line = q.check ? checkLine(q.check, q) : null
  if (!quote && !line && !q.adminNote) return null
  return (
    <section
      aria-label="Giải thích"
      className="space-y-3 rounded-2xl border border-banana-200 bg-banana-50/60 px-4 py-3 text-sm dark:border-night-line dark:bg-night-card"
    >
      {line && (
        <p className="flex gap-2 font-medium">
          <span aria-hidden="true">{line.icon}</span>
          <span>{line.text}</span>
        </p>
      )}
      {quote && (
        <figure className="space-y-1">
          <blockquote lang="en" className="border-l-4 border-minion-500 pl-3 italic leading-relaxed text-slate-700 dark:text-slate-200">
            “{quote.text}”
          </blockquote>
          {quote.source && <figcaption className="pl-4 text-xs text-slate-500 dark:text-slate-400">— {quote.source}</figcaption>}
        </figure>
      )}
      {q.adminNote && (
        <p className="whitespace-pre-line">
          <span className="font-semibold">Ghi chú: </span>
          {q.adminNote}
        </p>
      )}
    </section>
  )
}
