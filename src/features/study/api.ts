// Data for the learning screens. RLS limits members to published subjects and their own stats.
import { useQuery } from '@tanstack/react-query'
import type { Tables } from '../../lib/database.types'
import { readCheck, readExplanation } from '../../lib/quiz/explain'
import type { QuestionStat, QuizQuestion, Source } from '../../lib/quiz/session'
import { supabase } from '../../lib/supabase'

export type SubjectSummary = Tables<'subject_summary'>

export const imageUrl = (path: string | null) =>
  path ? supabase.storage.from('question-images').getPublicUrl(path).data.publicUrl : null

/** Today's date in Vietnam time, as the my_study_time view stores it (YYYY-MM-DD). */
export const todayVN = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

type Response = { data: unknown; error: { message: string } | null }

/** Data of a query that always returns something (a list, or .single()); throws on error. */
async function rows<R extends Response>(p: PromiseLike<R>): Promise<NonNullable<R['data']>> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as NonNullable<R['data']>
}

/** Data of a .maybeSingle() query: the row or null; throws on error. */
async function maybeRow<R extends Response>(p: PromiseLike<R>): Promise<R['data']> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data
}

export type SubjectProgress = { answered: number; correctLast: number }

/** Home: every visible subject, my pins, my progress per subject and today's study time. */
export function useHomeData() {
  return useQuery({
    queryKey: ['study', 'home'],
    queryFn: async () => {
      const [subjects, pins, stats, time] = await Promise.all([
        rows(supabase.from('subject_summary').select('*').order('sort_order').order('code')),
        rows(supabase.from('user_subjects').select('subject_code, pinned_at')),
        rows(supabase.from('my_question_stats').select('subject_code, last_correct')),
        rows(supabase.from('my_study_time').select('day, seconds')),
      ])
      const progress = new Map<string, SubjectProgress>()
      for (const s of stats) {
        const p = progress.get(s.subject_code!) ?? { answered: 0, correctLast: 0 }
        p.answered++
        if (s.last_correct) p.correctLast++
        progress.set(s.subject_code!, p)
      }
      const today = todayVN()
      return {
        subjects,
        pinned: new Set(pins.map((p) => p.subject_code)),
        progress,
        todaySeconds: time.filter((t) => t.day === today).reduce((sum, t) => sum + (t.seconds ?? 0), 0),
        totalSeconds: time.reduce((sum, t) => sum + (t.seconds ?? 0), 0),
      }
    },
  })
}

export type ExamProgress = { id: string; name: string; total: number; practicable: number; answered: number; sourceUrl: string | null }

/** Subject page: summary, my stats (wrong / new counts) and per-exam progress. */
export function useSubjectData(code: string) {
  return useQuery({
    queryKey: ['study', 'subject', code],
    queryFn: async () => {
      const [summary, exams, questions, stats, pin, time] = await Promise.all([
        maybeRow(supabase.from('subject_summary').select('*').eq('code', code).maybeSingle()),
        rows(supabase.from('exams').select('id, name, question_count, source_url').eq('subject_code', code).order('name')),
        rows(supabase.from('questions').select('id, exam_id, qhash, options(is_correct)').eq('subject_code', code)),
        rows(supabase.from('my_question_stats').select('qhash, last_correct').eq('subject_code', code)),
        maybeRow(supabase.from('user_subjects').select('subject_code').eq('subject_code', code).maybeSingle()),
        rows(supabase.from('my_study_time').select('seconds').eq('subject_code', code)),
      ])
      if (!summary) return null
      const last = new Map(stats.map((s) => [s.qhash!, s.last_correct]))
      const answerable = questions.filter((q) => q.options.some((o) => o.is_correct))
      const bankHashes = new Set(answerable.map((q) => q.qhash))
      const examProgress: ExamProgress[] = exams.map((e) => {
        const own = questions.filter((q) => q.exam_id === e.id)
        const ok = own.filter((q) => q.options.some((o) => o.is_correct))
        return {
          id: e.id,
          name: e.name,
          total: own.length,
          practicable: ok.length,
          answered: new Set(ok.filter((q) => last.has(q.qhash)).map((q) => q.qhash)).size,
          sourceUrl: e.source_url,
        }
      })
      const wrong = [...bankHashes].filter((h) => last.get(h) === false).length
      const answered = [...bankHashes].filter((h) => last.has(h)).length
      const correctLast = [...bankHashes].filter((h) => last.get(h) === true).length
      return {
        summary,
        exams: examProgress,
        bank: bankHashes.size,
        answered,
        correctLast,
        wrong,
        fresh: bankHashes.size - answered,
        pinned: !!pin,
        seconds: time.reduce((sum, t) => sum + (t.seconds ?? 0), 0),
      }
    },
  })
}

type QuestionWithOptions = {
  id: string | null
  qhash: string | null
  number: number | null
  exam_id: string | null
  choose: number | null
  text: string | null
  figure_path: string | null
  source_image_path: string | null
  explain?: unknown
  verification?: unknown
  explanation?: string | null
  options: { key: string; text: string; is_correct: boolean; position: number }[]
}

function toQuiz(q: QuestionWithOptions): QuizQuestion {
  const options = [...q.options].sort((a, b) => a.position - b.position)
  const keys = options.map((o) => o.key)
  const answers = options.filter((o) => o.is_correct).map((o) => o.key)
  const explanation = readExplanation(q.explain, keys, answers)
  return {
    id: q.id!,
    qhash: q.qhash!,
    number: q.number ?? 0,
    examName: (q.exam_id ?? '').split('-').slice(1).join('-'),
    choose: q.choose ?? 1,
    text: q.text ?? '',
    figureUrl: imageUrl(q.figure_path),
    sourceUrl: imageUrl(q.source_image_path),
    options: options.map((o) => ({ key: o.key, text: o.text })),
    answers,
    explanation,
    check: readCheck(q.verification, keys, answers, explanation),
    adminNote: q.explanation?.trim() || null,
  }
}

// ------------------------------------------------------------------ session writes

export async function startSession(p: {
  subject: string
  source: Source | 'mock'
  examId?: string
  questionIds: string[]
  timeLimitSeconds?: number
}): Promise<string> {
  const data = await rows(
    supabase
      .from('sessions')
      .insert({
        subject_code: p.subject,
        mode: p.source === 'mock' ? 'mock' : 'practice',
        source: p.source,
        exam_id: p.examId ?? null,
        question_ids: p.questionIds,
        total: p.questionIds.length,
        time_limit_seconds: p.timeLimitSeconds ?? null,
      })
      .select('id')
      .single(),
  )
  return data.id
}

export async function recordAnswer(sessionId: string, questionId: string, chosen: string[], correct: boolean) {
  await rows(
    supabase.from('answers').insert({ session_id: sessionId, question_id: questionId, chosen, is_correct: correct }),
  )
}

/** Mock exam submit: every answered question at once (unanswered ones are not stored). */
export async function recordAnswers(
  sessionId: string,
  answers: { questionId: string; chosen: string[]; correct: boolean; flagged: boolean }[],
) {
  if (answers.length === 0) return
  await rows(
    supabase.from('answers').insert(
      answers.map((a) => ({
        session_id: sessionId,
        question_id: a.questionId,
        chosen: a.chosen,
        is_correct: a.correct,
        flagged: a.flagged,
      })),
    ),
  )
}

export async function saveSession(sessionId: string, activeSeconds: number, correct: number, finished: boolean) {
  await rows(
    supabase
      .from('sessions')
      .update({
        active_seconds: Math.round(activeSeconds),
        correct_count: correct,
        ...(finished ? { finished_at: new Date().toISOString() } : {}),
      })
      .eq('id', sessionId),
  )
}

export async function reportQuestion(questionId: string, message: string) {
  await rows(supabase.from('reports').insert({ question_id: questionId, message }))
}

export async function setPinned(subject: string, pinned: boolean) {
  if (pinned) await rows(supabase.from('user_subjects').upsert({ subject_code: subject }, { ignoreDuplicates: true }))
  else await rows(supabase.from('user_subjects').delete().eq('subject_code', subject))
}

const QUESTION_COLUMNS =
  'id, qhash, number, exam_id, choose, text, figure_path, source_image_path, explain, verification, explanation, options(key, text, is_correct, position)'

// ------------------------------------------------------------------ results and history

export type Session = Tables<'sessions'>

export type ReviewItem = {
  question: QuizQuestion
  chosen: string[]
  answered: boolean
  correct: boolean
  flagged: boolean
}

/** One finished (or abandoned) session with every question and what I answered. */
export function useSessionResult(sessionId: string) {
  return useQuery({
    queryKey: ['study', 'result', sessionId],
    queryFn: async () => {
      const session = await maybeRow(supabase.from('sessions').select('*').eq('id', sessionId).maybeSingle())
      if (!session) return null
      const [answers, questions, subject] = await Promise.all([
        rows(supabase.from('answers').select('question_id, chosen, is_correct, flagged, answered_at').eq('session_id', sessionId).order('answered_at')),
        rows(
          supabase.from('questions').select(QUESTION_COLUMNS).in('id', session.question_ids) as unknown as PromiseLike<{
            data: QuestionWithOptions[] | null
            error: { message: string } | null
          }>,
        ),
        maybeRow(supabase.from('subjects').select('code, name').eq('code', session.subject_code).maybeSingle()),
      ])
      const byId = new Map(questions.map((q) => [q.id!, toQuiz(q)]))
      // Last answer per question wins (practice allows only one, mock stores one)
      const answerOf = new Map(answers.map((a) => [a.question_id, a]))
      const items: ReviewItem[] = session.question_ids
        .filter((id) => byId.has(id))
        .map((id) => {
          const a = answerOf.get(id)
          return {
            question: byId.get(id)!,
            chosen: a?.chosen ?? [],
            answered: !!a,
            correct: a?.is_correct ?? false,
            flagged: a?.flagged ?? false,
          }
        })
      return { session, subject, items }
    },
  })
}

/** History: my latest sessions and study time per day. */
export function useHistory() {
  return useQuery({
    queryKey: ['study', 'history'],
    queryFn: async () => {
      const [sessions, time] = await Promise.all([
        rows(supabase.from('sessions').select('*').order('started_at', { ascending: false }).limit(100)),
        rows(supabase.from('my_study_time').select('day, subject_code, seconds, sessions')),
      ])
      const perDay = new Map<string, number>()
      for (const t of time) perDay.set(t.day!, (perDay.get(t.day!) ?? 0) + (t.seconds ?? 0))
      return { sessions, perDay }
    },
  })
}

/** Questions a practice session can use (only ones with a known answer), plus my stats. */
export async function loadPracticePool(subject: string, source: Source, examId?: string) {
  const query =
    source === 'exam' && examId
      ? supabase.from('questions').select(QUESTION_COLUMNS).eq('exam_id', examId).order('number')
      : supabase.from('question_bank').select(QUESTION_COLUMNS).eq('subject_code', subject).order('exam_id').order('number')
  const [questions, stats] = await Promise.all([
    rows(query as unknown as PromiseLike<{ data: QuestionWithOptions[] | null; error: { message: string } | null }>),
    rows(supabase.from('my_question_stats').select('qhash, last_correct').eq('subject_code', subject)),
  ])
  return {
    questions: questions.filter((q) => q.options.some((o) => o.is_correct)).map(toQuiz),
    stats: stats as QuestionStat[],
  }
}
