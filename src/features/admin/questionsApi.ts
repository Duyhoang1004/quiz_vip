// Admin data for reviewing questions and handling reports.
import { useQuery } from '@tanstack/react-query'
import type { Enums } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'
import type { EditOption } from './editor'

async function must<R extends { data: unknown; error: { message: string } | null }>(p: PromiseLike<R>) {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as NonNullable<R['data']>
}

export type QueueItem = {
  id: string
  exam_id: string
  number: number
  text: string
  choose: number
  status: Enums<'question_status'>
  needs_review: boolean
  notes: string[]
  correctCount: number
  openReports: number
}

/** Every question of a subject with what an admin needs to triage it. */
export function useReviewQueue(subject: string | null) {
  return useQuery({
    queryKey: ['admin', 'queue', subject],
    enabled: !!subject,
    queryFn: async () => {
      const [questions, reports, exams] = await Promise.all([
        must(
          supabase
            .from('questions')
            .select('id, exam_id, number, text, choose, status, needs_review, notes, options(is_correct)')
            .eq('subject_code', subject!)
            .order('exam_id')
            .order('number'),
        ),
        must(supabase.from('reports').select('question_id').eq('status', 'open')),
        must(supabase.from('exams').select('id, name').eq('subject_code', subject!).order('name')),
      ])
      const reportCount = new Map<string, number>()
      for (const r of reports) reportCount.set(r.question_id, (reportCount.get(r.question_id) ?? 0) + 1)
      const items: QueueItem[] = questions.map((q) => ({
        id: q.id,
        exam_id: q.exam_id,
        number: q.number,
        text: q.text,
        choose: q.choose,
        status: q.status,
        needs_review: q.needs_review,
        notes: q.notes,
        correctCount: q.options.filter((o) => o.is_correct).length,
        openReports: reportCount.get(q.id) ?? 0,
      }))
      return { items, exams }
    },
  })
}

export function useAdminSubjects() {
  return useQuery({
    queryKey: ['admin', 'subject-codes'],
    queryFn: () => must(supabase.from('subjects').select('code, name').order('sort_order').order('code')),
  })
}

/** One question for the editor, with its options and open reports. */
export function useEditableQuestion(id: string) {
  return useQuery({
    queryKey: ['admin', 'question', id],
    queryFn: async () => {
      const [question, reports] = await Promise.all([
        must(
          supabase
            .from('questions')
            .select('*, options(key, text, is_correct, position), exams(name)')
            .eq('id', id)
            .maybeSingle(),
        ),
        must(
          supabase
            .from('reports')
            .select('id, message, created_at, status, reporter:profiles!reports_user_id_fkey(display_name, email)')
            .eq('question_id', id)
            .eq('status', 'open')
            .order('created_at'),
        ),
      ])
      return { question, reports }
    },
  })
}

export async function saveQuestion(p: {
  id: string
  text: string
  choose: number
  options: EditOption[]
  verify: boolean
  keepFigure: boolean
  explanation: string
}) {
  const { error } = await supabase.rpc('admin_save_question', {
    p_id: p.id,
    p_text: p.text,
    p_choose: p.choose,
    p_options: p.options.map((o) => ({ key: o.key, text: o.text, is_correct: o.is_correct })),
    p_verify: p.verify,
    p_keep_figure: p.keepFigure,
    p_explanation: p.explanation,
  })
  if (error) throw new Error(error.message)
}

export async function verifyCleanDrafts(examId: string): Promise<number> {
  const { data, error } = await supabase.rpc('admin_verify_clean', { p_exam_id: examId })
  if (error) throw new Error(error.message)
  return data ?? 0
}

export type ReportStatus = Enums<'report_status'>

export function useReports(status: ReportStatus) {
  return useQuery({
    queryKey: ['admin', 'reports', status],
    queryFn: () =>
      must(
        supabase
          .from('reports')
          .select(
            'id, message, created_at, resolved_at, status, question_id, question:questions(text, number, exam_id), reporter:profiles!reports_user_id_fkey(display_name, email)',
          )
          .eq('status', status)
          .order('created_at', { ascending: status === 'open' })
          .limit(200),
      ),
  })
}

export async function resolveReport(id: number, status: ReportStatus, adminId: string) {
  const resolved = status !== 'open'
  const { error } = await supabase
    .from('reports')
    .update({ status, resolved_by: resolved ? adminId : null, resolved_at: resolved ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

// The editor walks through the queue the admin opened it from
const QUEUE_KEY = 'qb-review-queue'
export const saveQueue = (ids: string[]) => sessionStorage.setItem(QUEUE_KEY, JSON.stringify(ids))
export function loadQueue(): string[] {
  try {
    const ids = JSON.parse(sessionStorage.getItem(QUEUE_KEY) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}
