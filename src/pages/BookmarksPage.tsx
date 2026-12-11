import { Link } from '@/lib/router'
import { trackLessons, tracks } from '@/data'
import { useProgress } from '@/lib/storage'

export function BookmarksPage() {
  const p = useProgress()
  const all = tracks.flatMap(trackLessons)
  const marked = p.bookmarks.map((id) => all.find((l) => l.id === id)).filter(Boolean)

  return (
    <div className="anim-fade-up">
      <h1 className="text-2xl font-bold tracking-tight">Bookmarks</h1>
      <p className="mt-1 mb-6 text-sm" style={{ color: 'var(--text-3)' }}>Lessons you flagged with ☆ / 🔖.</p>
      {marked.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-3)' }}>
          No bookmarks yet — tap the ☆ on any lesson header.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border" style={{ background: 'var(--bg-panel)' }}>
          {marked.map((l, i) => (
            <Link key={l!.id} to={`/lesson/${l!.id}`} className="block border-b px-4 py-3 text-sm last:border-b-0 hover:opacity-75">
              <span className="mr-2">🔖</span>
              <span className="font-medium">{l!.title}</span>
              <span className="block text-[11px]" style={{ color: 'var(--text-3)' }}>{l!.summary}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
