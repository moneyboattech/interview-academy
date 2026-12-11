import { Link } from '@/lib/router'
import { tracks } from '@/data'
import { useProgress } from '@/lib/storage'
import { ProgressBar, trackColor } from '@/components/layout/Shell'
import type { Track } from '@/types'

const PRIORITY_LABEL: Record<string, string> = {
  must: '⭐ MUST KNOW',
  good: '○ good to know',
  skip: '— skip for now',
}
const PRIORITY_BG: Record<string, string> = {
  must: 'var(--accent-soft)',
  good: 'transparent',
  skip: 'transparent',
}
const PRIORITY_COLOR: Record<string, string> = {
  must: 'var(--accent)',
  good: 'var(--text-3)',
  skip: 'var(--text-3)',
}

const CONF_COLOR: Record<string, string> = {
  'not-learned': 'var(--text-3)',
  learning: 'var(--cloud)',
  understood: '#16a34a',
  'needs-revision': '#dc2626',
  mastered: '#7c3aed',
}

export function TrackPage({ trackId }: { trackId: Track['id'] }) {
  const p = useProgress()
  const t = tracks.find((x) => x.id === trackId)
  if (!t) return <p>Track not found.</p>
  const lessons = t.modules.flatMap((m) => m.lessons)

  return (
    <div className="anim-fade-up">
      <header className="mb-8">
        <div className="mb-1 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: trackColor(t.id) }} />
          <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-3)' }}>{t.blurb}</p>
        <div className="mt-4 max-w-sm">
          <ProgressBar pct={pctOf(lessons, p.completedLessons)} color={trackColor(t.id)} />
          <div className="mt-1 text-[11px]" style={{ color: 'var(--text-3)' }}>
            {lessons.filter((l) => p.completedLessons.includes(l.id)).length}/{lessons.length} lessons · {t.modules.length} modules
          </div>
        </div>
      </header>

      <div className="space-y-8">
        {t.modules.map((m, mi) => (
          <section key={m.id}>
            <div className="mb-2.5">
              <h2 className="text-lg font-bold">
                <span className="mr-2 text-sm font-semibold" style={{ color: 'var(--text-3)' }}>Module {mi + 1}</span>
                {m.title}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>{m.blurb}</p>
            </div>
            <div className="overflow-hidden rounded-xl border" style={{ background: 'var(--bg-panel)' }}>
              {m.lessons.map((l) => {
                const completed = p.completedLessons.includes(l.id)
                const conf = p.confidence[l.id] as string | undefined
                const bookmarked = p.bookmarks.includes(l.id)
                return (
                  <Link
                    key={l.id}
                    to={`/lesson/${l.id}`}
                    className="flex items-center gap-3 border-b px-4 py-3 transition last:border-b-0 hover:opacity-80"
                    style={{ background: PRIORITY_BG[l.priority] }}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                      style={{
                        background: completed ? CONF_COLOR[conf ?? 'not-learned'] ?? 'var(--accent)' : 'var(--bg-inset)',
                        color: completed ? '#fff' : 'var(--text-3)',
                      }}
                    >
                      {completed ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium" style={{ color: 'var(--text)' }}>
                        {bookmarked && <span className="mr-1">🔖</span>}
                        {l.title}
                      </span>
                      <span className="block truncate text-[11px]" style={{ color: 'var(--text-3)' }}>
                        {l.summary}
                      </span>
                    </span>
                    <span
                      className="hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide sm:block"
                      style={{ color: PRIORITY_COLOR[l.priority] }}
                    >
                      {PRIORITY_LABEL[l.priority]}
                    </span>
                    <span className="shrink-0 text-[11px]" style={{ color: 'var(--text-3)' }}>
                      {l.minutes}m
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-8 text-[11px] leading-relaxed" style={{ color: 'var(--text-3)' }}>
        ⭐ MUST KNOW = frequently used, high interview value. Good-to-know lessons are concise; skip-for-now topics are
        listed deliberately so you know what is being deprioritised.
      </p>
    </div>
  )
}

function pctOf(lessons: { id: string }[], completed: string[]): number {
  return lessons.length ? Math.round((completed.filter((c) => lessons.some((l) => l.id === c)).length / lessons.length) * 100) : 0
}
