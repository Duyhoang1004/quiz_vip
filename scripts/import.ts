// Import the OCR tool output (output/<SUBJECT>/<EXAM>/exam.json + questions.json + img/)
// into Supabase. Runs on the admin's machine with the secret (service role) key.
//
//   npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c --dry-run
//   npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c
//
// Rules (docs/DESIGN.md §10): a new subject is created hidden; new questions are inserted
// as drafts; drafts are updated from the new OCR; questions an admin verified are never
// overwritten. Images already in Storage with the same size are not uploaded again.

import { createClient } from '@supabase/supabase-js'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  annotationsChanged,
  BUCKET,
  decide,
  examId,
  storagePath,
  toRows,
  validateExam,
  type Action,
  type ExamFile,
  type ExistingQuestion,
  type QuestionFile,
} from './import-lib.ts'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const roots = args.filter((a) => !a.startsWith('--'))

if (roots.length === 0) {
  console.log('Usage: npm run import -- <output folder of a subject, an exam or all> [--dry-run]')
  process.exit(1)
}

const url = process.env.VITE_SUPABASE_URL
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
if (secret?.startsWith('sb_publishable_')) {
  console.error('SUPABASE_SERVICE_ROLE_KEY holds a publishable key. Use the secret key (sb_secret_...).')
  process.exit(1)
}
const db = url && secret ? createClient(url, secret, { auth: { persistSession: false } }) : null
if (!db) {
  if (!dryRun) {
    console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.')
    console.error('Add the secret key (Supabase -> Project Settings -> API Keys -> Secret keys), or use --dry-run.')
    process.exit(1)
  }
  console.log('No secret key: checking the files only, without comparing to the database.\n')
}

/** Folders holding exam.json + questions.json, at most two levels below each root. */
function findExams(root: string, depth = 0): string[] {
  const dir = resolve(root)
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return []
  if (existsSync(join(dir, 'exam.json')) && existsSync(join(dir, 'questions.json'))) return [dir]
  if (depth >= 2) return []
  return readdirSync(dir)
    .sort()
    .flatMap((name) => findExams(join(dir, name), depth + 1))
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

async function check<T>(label: string, p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(`${label}: ${error.message}`)
  return data
}

async function importExam(dir: string) {
  const exam = readJson<ExamFile>(join(dir, 'exam.json'))
  const questions = readJson<QuestionFile[]>(join(dir, 'questions.json'))
  const id = examId(exam)
  console.log(`== ${id}  (${questions.length} questions)`)

  const errors = validateExam(exam, questions)
  if (errors.length) {
    errors.forEach((e) => console.log(`   ✗ ${e}`))
    throw new Error(`${id}: invalid data, nothing imported`)
  }

  const images = new Map<string, string>() // storage path -> local file
  for (const q of questions) {
    for (const rel of [q.source_image, q.figure]) {
      if (!rel) continue
      const local = join(dir, rel)
      if (!existsSync(local)) throw new Error(`${id}: missing image ${local}`)
      images.set(storagePath(exam, rel), local)
    }
  }
  const noAnswer = questions.filter((q) => q.answers.length === 0).length

  if (!db) {
    console.log(`   ✓ data valid · ${images.size} images · ${noAnswer} questions without an answer\n`)
    return { inserted: questions.length, updated: 0, unchanged: 0, kept: 0, changedVerified: 0, annotated: 0, uploaded: images.size }
  }

  // ---- what is already there
  const subject = await check('read subject', db.from('subjects').select('code').eq('code', exam.subject).maybeSingle())
  const stored = await check(
    'read questions',
    db
      .from('questions')
      .select('id, status, choose, text, figure_path, source_image_path, qhash, needs_review, notes, answer_from, explain, verification, options(key, text, is_correct, position)')
      .eq('exam_id', id),
  )
  const existing = new Map<string, ExistingQuestion>(stored.map((s) => [s.id, s as ExistingQuestion]))

  const plan = questions.map((q) => {
    const rows = toRows(exam, q)
    const old = existing.get(q.id)
    return { rows, action: decide(rows, old) as Action, notes: annotationsChanged(rows, old) }
  })
  const count = (a: Action) => plan.filter((p) => p.action === a).length
  const toWrite = plan.filter((p) => p.action === 'insert' || p.action === 'update')
  // verified by an admin: only the explanation and answer check are refreshed
  const toAnnotate = plan.filter((p) => p.notes)

  const listed = await check('list images', db.storage.from(BUCKET).list(`${exam.subject}/${exam.exam}`, { limit: 1000 }))
  const remoteSize = new Map(listed.map((f) => [`${exam.subject}/${exam.exam}/${f.name}`, Number(f.metadata?.size ?? -1)]))
  const uploads = [...images].filter(([path, local]) => remoteSize.get(path) !== statSync(local).size)

  console.log(
    `   ${subject ? 'subject exists' : 'NEW subject (hidden until published)'} · ` +
      `new ${count('insert')} · update ${count('update')} · unchanged ${count('unchanged')} · ` +
      `verified kept ${count('keep-verified') + count('keep-verified-changed')} ` +
      `(explanations refreshed ${toAnnotate.length}) · images to upload ${uploads.length}/${images.size}`,
  )
  for (const p of plan.filter((p) => p.action === 'keep-verified-changed'))
    console.log(`   ! ${p.rows.question.id}: verified by an admin, new OCR differs - kept the admin's version`)

  const summary = {
    inserted: count('insert'),
    updated: count('update'),
    unchanged: count('unchanged'),
    kept: count('keep-verified'),
    changedVerified: count('keep-verified-changed'),
    annotated: toAnnotate.length,
    uploaded: uploads.length,
  }
  if (dryRun) {
    console.log('   (dry run: nothing written)\n')
    return summary
  }

  // ---- write: subject, exam, images, questions, options
  if (!subject)
    await check('create subject', db.from('subjects').insert({ code: exam.subject, name: exam.subject, is_published: false }))
  await check(
    'save exam',
    db.from('exams').upsert({
      id,
      subject_code: exam.subject,
      name: exam.exam,
      term: exam.term,
      kind: exam.kind,
      source_url: exam.source_url,
      question_count: questions.length,
      imported_at: new Date().toISOString(),
    }),
  )

  for (const [path, local] of uploads) {
    await check(
      `upload ${path}`,
      db.storage.from(BUCKET).upload(path, readFileSync(local), {
        contentType: 'image/webp',
        upsert: true,
        cacheControl: '604800',
      }),
    )
  }

  if (toWrite.length) {
    await check('save questions', db.from('questions').upsert(toWrite.map((p) => p.rows.question)))
    const ids = toWrite.map((p) => p.rows.question.id)
    await check('clear old options', db.from('options').delete().in('question_id', ids))
    await check('save options', db.from('options').insert(toWrite.flatMap((p) => p.rows.options)))
  }
  for (const p of toAnnotate) {
    const { id, explain, verification } = p.rows.question
    await check(`save explanation ${id}`, db.from('questions').update({ explain, verification }).eq('id', id))
  }
  console.log('   ✓ written\n')
  return summary
}

const dirs = roots.flatMap((r) => findExams(r))
if (dirs.length === 0) {
  console.error(`No exam folders (with exam.json + questions.json) under: ${roots.join(', ')}`)
  process.exit(1)
}

let failed = 0
const total = { inserted: 0, updated: 0, unchanged: 0, kept: 0, changedVerified: 0, annotated: 0, uploaded: 0 }
for (const dir of dirs) {
  try {
    const s = await importExam(dir)
    for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += s[k]
  } catch (e) {
    failed++
    console.error(`   ✗ ${(e as Error).message}\n`)
  }
}

console.log(
  `${dryRun ? 'Dry run' : 'Done'}: ${dirs.length - failed}/${dirs.length} exams · ` +
    `new ${total.inserted} · updated ${total.updated} · unchanged ${total.unchanged} · ` +
    `verified kept ${total.kept + total.changedVerified} (${total.changedVerified} differ, ` +
    `${total.annotated} explanations refreshed) · images ${total.uploaded}`,
)
if (!dryRun && total.inserted > 0)
  console.log('Next: Admin -> Môn học to name the subject and publish it.')
process.exit(failed ? 1 : 0)
