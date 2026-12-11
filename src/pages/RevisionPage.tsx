import { Link } from '@/lib/router'
import { useProgress, demoteReview, promoteReview } from '@/lib/storage'
import { trackLessons, tracks } from '@/data'

export function RevisionPage() {
  const p = useProgress()
  const today = new Date().toISOString().slice(0, 10)
  const all = tracks.flatMap(trackLessons)
  const entries = Object.entries(p.revision)
    .map(([id, r]) => ({ lesson: all.find((l) => l.id === id), r, id }))
    .filter((e): e is { lesson: NonNullable<typeof e.lesson>; r: typeof e.r; id: string } => !!e.lesson)
    .sort((a, b) => a.r.due.localeCompare(b.r.due))

  const due = entries.filter((e) => e.r.due <= today)
  const upcoming = entries.filter((e) => e.r.due > today)

  return (
    <div className="anim-fade-up">
      <h1 className="text-2xl font-bold tracking-tight">Revision</h1>
      <p className="mt-1 mb-6 text-sm" style={{ color: 'var(--text-3)' }}>
        Spaced repetition: same day → next day → 3 days → 7 days → 14 days. Getting a quiz question right extends the
        interval; getting it wrong brings the topic back sooner.
      </p>

      <Section title={`Due now (${due.length})`}>
        {due.length === 0 && <Empty>You're all caught up. Complete lessons or retake quizzes to build the queue.</Empty>}
        {due.map(({ lesson, r }) => (
          <Row key={lesson.id} title={lesson.title} badge={dueBadge(r.due)} to={`/lesson/${lesson.id}`}>
            <button className="text-[11px] underline" onClick={(e) => { e.preventDefault(); promoteReview(lesson.id) }}>done → next interval</button>
            <button className="text-[11px] underline" onClick={(e) => { e.preventDefault(); demoteReview(lesson.id) }}>struggled → sooner</button>
          </Row>
        ))}
      </Section>

      <Section title={`Scheduled later (${upcoming.length})`}>
        {upcoming.map(({ lesson, r }) => (
          <Row key={lesson.id} title={lesson.title} badge={`due ${r.due}`} to={`/lesson/${lesson.id}`} />
        ))}
      </Section>
    </div>
  )
}

function dueBadge(d: string): string {
  return d <= new Date().toISOString().slice(0, 10) ? 'DUE' : d
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>{title}</h2>
      <div className="overflow-hidden rounded-xl border" style={{ background: 'var(--bg-panel)' }}>{children}</div>
    </section>
  )
}
function Row({ title, badge, to, children }: { title: string; badge: string; to: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0">
      <Link to={to} className="flex-1 hover:underline" style={{ color: 'var(--text-2)' }}>{title}</Link>
      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: badge === 'DUE' ? 'color-mix(in srgb, #dc2626 12%, transparent)' : 'var(--bg-inset)', color: badge === 'DUE' ? '#dc2626' : 'var(--text-3)' }}>
        {badge}
      </span>
      <span className="flex gap-3 text-xs">{children}</span>
    </div>
  )
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-4 text-sm" style={{ color: 'var(--text-3)' }}>{children}</div>
}
