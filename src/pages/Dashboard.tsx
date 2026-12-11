import { Link } from '@/lib/router'
import { tracks, trackLessons, questionsFor } from '@/data'
import type { Track } from '@/types'
import { useProgress, resetProgress } from '@/lib/storage'
import { trackColor } from '@/components/layout/Shell'

export function Dashboard({ navigate }: { navigate: (to: string) => void }) {
  const p = useProgress()
  const allLessons = tracks.flatMap(trackLessons)
  const done = allLessons.filter((l) => p.completedLessons.includes(l.id)).length
  const overall = allLessons.length ? Math.round((done / allLessons.length) * 100) : 0
  const due = Object.entries(p.revision).filter(([, r]) => r.due <= new Date().toISOString().slice(0, 10))
  const weak = Object.entries(p.confidence).filter(([, c]) => c === 'needs-revision')
  const answered = p.quizResults.length
  const accuracy = answered ? Math.round((p.quizResults.filter((r) => r.correct).length / answered) * 100) : 0
  const resume = p.lastLesson ? allLessons.find((l) => l.id === p.lastLesson) : undefined
  const nextUnDone = allLessons.find((l) => !p.completedLessons.includes(l.id))
  const nextLesson = nextUnDone ?? resume ?? allLessons[0]

  return (
    <div className="anim-fade-up">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Good to see you.</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-3)' }}>
          Three tracks · SDE-2 interview readiness · {streakBadge(p)}
        </p>
      </header>

      <div className="mb-8 grid gap-3 sm:grid-cols-4">
        <Stat label="Overall progress" value={`${overall}%`} sub={`${done}/${allLessons.length} lessons`} accent="var(--accent)" />
        <Stat label="Quiz accuracy" value={answered ? `${accuracy}%` : '—'} sub={`${answered} answers`} accent="#16a34a" />
        <Stat label="Due for revision" value={String(due.length)} sub={due.length ? 'spaced repetition' : 'all caught up'} accent="#b45309" />
        <Stat label="Learning streak" value={String(p.streak.count)} sub="days in a row" accent="#e11d48" />
      </div>

      {weak.length > 0 && (
        <section className="mb-8 rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>Weakest topics</h2>
          <div className="flex flex-wrap gap-2">
            {weak.map(([id]) => {
              const found = allLessons.find((l) => l.id === id)
              return found ? (
                <Link
                  key={id}
                  to={`/lesson/${id}`}
                  className="rounded-full px-2.5 py-1 text-xs font-medium"
                  style={{ background: 'color-mix(in srgb, #dc2626 12%, transparent)', color: '#dc2626' }}
                >
                  {found.title}
                </Link>
              ) : null
            })}
          </div>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>Tracks</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {tracks.map((t) => {
            const lessons = trackLessons(t)
            const d = lessons.filter((l) => p.completedLessons.includes(l.id)).length
            const pct = lessons.length ? Math.round((d / lessons.length) * 100) : 0
            return (
              <Link
                key={t.id}
                to={`/track/${t.id}`}
                className="rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                style={{ background: 'var(--bg-panel)' }}
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: trackColor(t.id) }} />
                  <span className="text-sm font-semibold">{t.title}</span>
                </div>
                <p className="mb-3 text-xs leading-relaxed" style={{ color: 'var(--text-3)' }}>{t.blurb}</p>
                <ProgressBar pct={pct} color={trackColor(t.id)} />
                <div className="mt-1.5 text-[11px]" style={{ color: 'var(--text-3)' }}>
                  {t.modules.length} modules · {lessons.length} lessons · {questionsFor(t.id).length} quiz questions
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {nextLesson && (
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5" style={{ background: 'var(--accent-soft)' }}>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>Recommended next</div>
            <div className="mt-1 text-base font-semibold">{nextLesson.title}</div>
            <div className="mt-0.5 text-xs" style={{ color: 'var(--text-3)' }}>
              {nextLesson.priority === 'must' ? '⭐ MUST KNOW · ' : ''}
              ~{nextLesson.minutes} min
            </div>
          </div>
          <button
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            style={{ background: 'var(--accent)' }}
            onClick={() => navigate(`/lesson/${nextLesson.id}`)}
          >
            Continue learning →
          </button>
        </section>
      )}

      {p.completedLessons.length > 3 && (
        <button
          className="mt-6 text-[11px] underline opacity-50 transition hover:opacity-100"
          onClick={() => {
            if (window.confirm('Reset all progress, scores and revision state?')) resetProgress()
          }}
        >
          Reset all progress
        </button>
      )}
    </div>
  )
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div className="rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
      <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>{label}</div>
      <div className="mt-1 text-2xl font-bold" style={{ color: accent }}>{value}</div>
      <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>{sub}</div>
    </div>
  )
}

export function ProgressBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-inset)' }}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

function streakBadge(p: ReturnType<typeof useProgress>) {
  return p.streak.count > 0 ? `🔥 ${p.streak.count}-day streak` : 'start your streak today'
}
