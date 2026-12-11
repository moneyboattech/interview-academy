import { useState } from 'react'
import { Link } from '@/lib/router'
import { findLesson, questionsFor, allLessonIds } from '@/data'
import { LessonSectionsView } from '@/components/lesson/Blocks'
import { useProgress, completeLesson, toggleBookmark, setConfidence as progressSetConfidence } from '@/lib/storage'
import { QuizEngine } from '@/components/quizzes/QuizEngine'
import { CONFIDENCE, type Confidence, type Track, type Lesson, type Module } from '@/types'

const CONF_COLOR: Record<Confidence, string> = {
  'not-learned': 'var(--text-3)',
  learning: 'var(--cloud)',
  understood: '#16a34a',
  'needs-revision': '#dc2626',
  mastered: '#7c3aed',
}
const CONF_LABEL: Record<Confidence, string> = {
  'not-learned': 'Not learned',
  learning: 'Learning',
  understood: 'Understood',
  'needs-revision': 'Needs revision',
  mastered: 'Mastered',
}

export function LessonPage({ lessonId }: { lessonId: string }) {
  const found = findLesson(lessonId)
  const p = useProgress()
  const [tab, setTab] = useState<'learn' | 'practice'>('learn')
  const [quizKey, setQuizKey] = useState(0)

  if (!found) {
    return (
      <p style={{ color: 'var(--text-3)' }}>
        Lesson not found: {lessonId}. <Link to="/dashboard" className="underline">Back to dashboard</Link>
      </p>
    )
  }
  const t = found as unknown as { track: Track; lesson: Lesson; module: Module }
  const { track, lesson, module } = t
  const completed = p.completedLessons.includes(lesson.id)
  const conf = (p.confidence[lesson.id] ?? 'not-learned') as Confidence
  const questions = questionsFor(track.id, module.id)
  const revision = p.revision[lesson.id]
  const revisionNote = revision
    ? `Review round ${Math.min(revision.stage + 1, 5)}${revision.due <= new Date().toISOString().slice(0, 10) ? ' · DUE TODAY' : ` · scheduled next: ${revision.due}`}`
    : null

  const idx = allLessonIds.indexOf(lesson.id)
  const prev = idx > 0 ? allLessonIds[idx - 1] : undefined
  const next = idx < allLessonIds.length - 1 ? allLessonIds[idx + 1] : undefined

  return (
    <div className="anim-fade-up">
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--text-3)' }}>
        <Link to={`/track/${track.id}`} className="hover:underline">{track.short}</Link>
        <span>›</span>
        <span>{module.title}</span>
        <span>›</span>
        <span style={{ color: 'var(--text-2)' }}>{lesson.title}</span>
      </nav>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            {lesson.priority === 'must' && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                ⭐ MUST KNOW
              </span>
            )}
            {lesson.priority === 'good' && (
              <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-3)' }}>Good to know</span>
            )}
            <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>~{lesson.minutes} min</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{lesson.title}</h1>
          <p className="mt-2 max-w-2xl text-sm italic leading-relaxed" style={{ color: 'var(--text-2)' }}>{lesson.summary}</p>
        </div>
        <button
          className="shrink-0 rounded-lg border p-2 text-sm transition hover:opacity-70"
          style={{ color: p.bookmarks.includes(lesson.id) ? '#b45309' : 'var(--text-3)' }}
          onClick={() => toggleBookmark(lesson.id)}
          title={p.bookmarks.includes(lesson.id) ? 'Remove bookmark' : 'Bookmark'}
        >
          {p.bookmarks.includes(lesson.id) ? '🔖' : '☆'}
        </button>
      </div>

      <div className="mb-6 flex gap-1 border-b">
        <TabBtn active={tab === 'learn'} onClick={() => setTab('learn')}>📖 Learn</TabBtn>
        <TabBtn active={tab === 'practice'} onClick={() => setTab('practice')}>🎤 Practice ({questions.length})</TabBtn>
      </div>

      {tab === 'learn' ? (
        <>
          <article>
            <LessonSectionsView sections={lesson.sections} />
            <LessonRecap lesson={lesson} />
            <LessonInterview lesson={lesson} />
            {lesson.sources && <Sources sources={lesson.sources} />}
          </article>

          <div className="mt-8 rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ background: completed ? '#16a34a' : 'var(--accent)' }}
                onClick={() => completeLesson(lesson.id)}
              >
                {completed ? '✓ Completed' : 'Mark lesson complete'}
              </button>
              <span className="text-xs" style={{ color: 'var(--text-3)' }}>{completed ? 'added to your revision schedule' : ''}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>Confidence:</span>
              {CONFIDENCE.map((c) => (
                <button
                  key={c}
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition"
                  style={{
                    background: conf === c ? CONF_COLOR[c] : 'transparent',
                    borderColor: conf === c ? CONF_COLOR[c] : 'var(--border)',
                    color: conf === c ? '#fff' : 'var(--text-3)',
                  }}
                  onClick={() => progressSetConfidence(lesson.id, c)}
                >
                  {CONF_LABEL[c]}
                </button>
              ))}
            </div>
            {revisionNote && <div className="mt-2 text-[11px]" style={{ color: 'var(--text-3)' }}>🔁 {revisionNote}</div>}
          </div>

          <nav className="mt-8 flex justify-between gap-3 text-sm">
            {prev ? <Link to={`/lesson/${prev}`} className="rounded-lg border px-3 py-2 transition hover:opacity-70" style={{ background: 'var(--bg-panel)' }}>← Prev lesson</Link> : <span />}
            {next ? <Link to={`/lesson/${next}`} className="rounded-lg border px-3 py-2 transition hover:opacity-70" style={{ background: 'var(--bg-panel)' }}>Next lesson →</Link> : <span />}
          </nav>
        </>
      ) : (
        <div key={quizKey}>
          <QuizEngine
            questions={questions}
            scoreKey={`${track.id}:${module.id}`}
            scoreLabel={`${module.title} quiz — topic-linked questions`}
          />
          <div className="mt-3 flex gap-2">
            <button
              className="rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-70"
              style={{ background: 'var(--bg-panel)' }}
              onClick={() => setQuizKey((k) => k + 1)}
            >
              ↻ Retake quiz
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className="-mb-px border-b-2 px-3 pb-2 text-sm font-semibold transition"
      style={{ borderColor: active ? 'var(--accent)' : 'transparent', color: active ? 'var(--accent)' : 'var(--text-3)' }}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function LessonRecap({ lesson }: { lesson: Lesson }) {
  return (
    <section className="mt-10 rounded-xl border p-5" style={{ background: 'var(--bg-panel)' }}>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>⚡ Quick revision</h2>
      <h3 className="mb-1.5 text-sm font-semibold">Five takeaways</h3>
      <ul className="mb-4 list-disc space-y-1 pl-5 text-sm" style={{ color: 'var(--text-2)' }}>
        {lesson.takeaways.map((tk, i) => <li key={i}>{tk}</li>)}
      </ul>
      <h3 className="mb-1.5 text-sm font-semibold">Terminology</h3>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {lesson.terminology.map((ti, i) => (
          <div key={i} className="rounded-lg border p-2.5 text-xs leading-relaxed">
            <strong style={{ color: 'var(--text)' }}>{ti.term}</strong>
            <div style={{ color: 'var(--text-3)' }}>{ti.def}</div>
          </div>
        ))}
      </div>
      <h3 className="mb-1.5 text-sm font-semibold">Mental model</h3>
      <div className="mb-4 rounded-lg p-3 text-sm italic" style={{ background: 'var(--accent-soft)', color: 'var(--text-2)' }}>
        {lesson.mentalModel}
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-semibold" style={{ color: 'var(--accent)' }}>⏱ 30-second interview answer</summary>
        <p className="mt-2 rounded-lg p-3 text-sm leading-relaxed" style={{ background: 'var(--bg-inset)', color: 'var(--text-2)' }}>
          {lesson.thirtySecondAnswer}
        </p>
      </details>
    </section>
  )
}

function LessonInterview({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const kindLabel = { concept: 'Conceptual', scenario: 'Scenario', followup: 'Difficult follow-up' } as const
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>🎤 Interview prep</h2>
      <div className="space-y-3">
        {lesson.interview.map((q, i) => (
          <div key={i} className="rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
            <div className="mb-2">
              <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: 'var(--bg-inset)', color: 'var(--text-3)' }}>
                {kindLabel[q.kind]}
              </span>
            </div>
            <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{q.question}</div>
            {!open[i] ? (
              <button
                className="mt-2.5 rounded-lg px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                onClick={() => setOpen((o) => ({ ...o, [i]: true }))}
              >
                Reveal expected answer
              </button>
            ) : (
              <div className="anim-fade-up mt-2.5 space-y-2 text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
                <div><strong style={{ color: 'var(--text)' }}>Expected answer:</strong> {q.answer}</div>
                <div><strong style={{ color: 'var(--text)' }}>Why it matters:</strong> {q.explanation}</div>
                <div><strong style={{ color: 'var(--text)' }}>Interviewer is testing:</strong> {q.testing}</div>
                <div style={{ color: 'var(--text-3)' }}><strong>Common wrong answer:</strong> {q.commonWrong}</div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function Sources({ sources }: { sources: { label: string; url: string }[] }) {
  return (
    <div className="mt-8 text-[11px]" style={{ color: 'var(--text-3)' }}>
      📎 Sources: {sources.map((s, i) => (
        <span key={i}>
          <a href={s.url} target="_blank" rel="noreferrer" className="underline hover:opacity-75">{s.label}</a>
          {i < sources.length - 1 && ' · '}
        </span>
      ))}
    </div>
  )
}
