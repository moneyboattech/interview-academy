import { useMemo, useState } from 'react'
import { tracks, trackLessons } from '@/data'
import { Link } from '@/lib/router'
import { useProgress, progress } from '@/lib/storage'
import type { LessonInterviewQ, Track } from '@/types'

type DeckItem = { topic: string; question: LessonInterviewQ }

const RUBRIC = ['Correctness', 'Completeness', 'Technical depth', 'Clarity'] as const

export function InterviewPage() {
  const [trackId, setTrackId] = useState<Track['id']>('azure')
  const [running, setRunning] = useState(false)

  if (!running) return <Intro start={(t) => { setTrackId(t); setRunning(true) }} report={trackId} />
  return <Session trackId={trackId} onExit={() => setRunning(false)} />
}

function Intro({ start, report }: { start: (t: Track['id']) => void; report: Track['id'] }) {
  const p = useProgress()
  const last = p.interviewSessions[report]
  return (
    <div className="anim-fade-up">
      <h1 className="text-2xl font-bold tracking-tight">Interview Arena</h1>
      <p className="mt-1 mb-6 text-sm leading-relaxed" style={{ color: 'var(--text-3)' }}>
        One question at a time, escalating difficulty. You answer first, then reveal the expected answer and grade
        yourself on a 4-dimension rubric. The rubric is <strong style={{ color: 'var(--text-2)' }}>self-assessed</strong> —
        this is honest about what automated scoring can and cannot do.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {tracks.map((t) => {
          const lessons = trackLessons(t)
          const qCount = lessons.reduce((n, l) => n + l.interview.length, 0)
          const sess = p.interviewSessions[t.id]
          return (
            <button
              key={t.id}
              className="rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
              style={{ background: 'var(--bg-panel)' }}
              onClick={() => start(t.id)}
            >
              <div className="text-sm font-semibold">{t.title}</div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-3)' }}>
                {qCount} questions · {lessons.length} lessons
              </div>
              {sess && (
                <div className="mt-2 text-[11px]" style={{ color: '#16a34a' }}>
                  last: {new Date(sess.at).toLocaleDateString()} · {avgRubric(sess.rubric)} avg
                </div>
              )}
            </button>
          )
        })}
      </div>
      {last && <p className="mt-6 text-xs" style={{ color: 'var(--text-3)' }}>Weak topics from your last Azure report are added to the lesson confidence as "needs revision".</p>}
    </div>
  )
}

function avgRubric(r: Record<string, number[]>): string {
  const all = Object.values(r).flat()
  return all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1) : '—'
}

function Session({ trackId, onExit }: { trackId: Track['id']; onExit: () => void }) {
  const track = tracks.find((t) => t.id === trackId)!
  const deck = useMemo<DeckItem[]>(
    () =>
      // escalate: concept → scenario → followup, then shuffle within type
      trackLessons(track).flatMap((l) => l.interview.map((q) => ({ topic: l.title, question: q }))),
    [track],
  )
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [scores, setScores] = useState<Record<number, number[]>>({})
  const [draft, setDraft] = useState<Record<number, string>>({})
  const done = i >= deck.length
  const item = deck[i]

  if (done) {
    const report = computeReport(deck, scores)
    return (
      <div className="anim-fade-up">
        <h1 className="text-2xl font-bold tracking-tight">Interview report · {track.title}</h1>
        <p className="mt-1 mb-6 text-sm" style={{ color: 'var(--text-3)' }}>
          Self-assessed rubric across {deck.length} questions.
        </p>
        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          {RUBRIC.map((dim, d) => {
            const vals = deck.map((_, qIdx) => scores[qIdx]?.[d]).filter(Boolean) as number[]
            const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—'
            return (
              <div key={d} className="rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
                <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>{dim}</div>
                <div className="mt-1 text-xl font-bold" style={{ color: 'var(--accent)' }}>{avg}/5</div>
              </div>
            )
          })}
        </div>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>{'Weak topics (avg < 3.5)'}</h2>
        <div className="mb-6 flex flex-wrap gap-2">
          {report.weak.length ? (
            report.weak.map(([topic]) => (
              <Link key={topic} to={`/lesson/${lessonIdByTopic(track, topic) ?? ''}`} className="rounded-full px-2.5 py-1 text-xs" style={{ background: 'color-mix(in srgb, #dc2626 12%, transparent)', color: '#dc2626' }}>
                {topic}
              </Link>
            ))
          ) : (
            <span className="text-sm" style={{ color: 'var(--text-3)' }}>None — strong session.</span>
          )}
        </div>
        <button
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          style={{ background: 'var(--accent)', opacity: report.weak.length ? 1 : 0.6, marginTop: report.weak.length ? 0 : -52 }}
          onClick={() => {
            const rubric: Record<string, number[]> = {}
            deck.forEach((dItem, qIdx) => {
              if (scores[qIdx]) rubric[dItem.topic] = [...(rubric[dItem.topic] ?? []), ...scores[qIdx]]
            })
            progress.set((s) => {
              s.interviewSessions[trackId] = { at: new Date().toISOString(), rubric, weakTopics: report.weak.map((w) => w[0]) }
              for (const [topic] of report.weak) {
                const lessonId = lessonIdByTopic(track, topic)
                if (lessonId) s.confidence[lessonId] = 'needs-revision'
              }
            })
            onExit()
          }}
        >
          {report.weak.length ? 'Save report & mark weak topics' : 'Save & exit'}
        </button>
      </div>
    )
  }

  const rates = scores[i]
  return (
    <div className="anim-fade-up">
      <nav className="mb-4 flex items-center justify-between text-xs" style={{ color: 'var(--text-3)' }}>
        <span>Mock interview · {track.short} · question {i + 1}/{deck.length} · topic: {item.topic}</span>
        <button className="underline" onClick={onExit}>exit</button>
      </nav>
      <div className="rounded-xl border p-5" style={{ background: 'var(--bg-panel)' }}>
        <span className="mb-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: 'var(--bg-inset)', color: 'var(--text-3)' }}>
          {item.question.kind === 'concept' ? 'Conceptual' : item.question.kind === 'scenario' ? 'Scenario' : 'Difficult follow-up'}
        </span>
        <div className="text-base font-semibold leading-relaxed">{item.question.question}</div>

        {!revealed ? (
          <div className="mt-5">
            <textarea
              className="w-full rounded-lg border p-3 text-sm leading-relaxed"
              style={{ background: 'var(--code-bg)', minHeight: 120 }}
              placeholder="Answer out loud or type your outline here before revealing the expected answer…"
              value={draft[i] ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, [i]: e.target.value }))}
            />
            <button
              className="mt-3 rounded-lg px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              style={{ background: 'var(--accent)' }}
              onClick={() => setRevealed(true)}
            >
              I've answered — show expected answer
            </button>
          </div>
        ) : (
          <div className="anim-fade-up mt-5 space-y-3">
            <div className="rounded-lg p-3 text-sm leading-relaxed" style={{ background: 'var(--accent-soft)', color: 'var(--text-2)' }}>
              <strong style={{ color: 'var(--text)' }}>Expected answer:</strong> {item.question.answer}
            </div>
            <div className="rounded-lg p-3 text-sm leading-relaxed" style={{ background: 'var(--bg-inset)', color: 'var(--text-2)' }}>
              <strong style={{ color: 'var(--text)' }}>Model explanation:</strong> {item.question.explanation}
            </div>
            <div className="rounded-lg p-3 text-xs leading-relaxed" style={{ background: 'var(--bg-inset)', color: 'var(--text-3)' }}>
              <strong style={{ color: 'var(--text-2)' }}>Interviewer is testing:</strong> {item.question.testing}
              <br />
              <strong>Common wrong answer:</strong> {item.question.commonWrong}
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>Grade yourself</div>
              {RUBRIC.map((dim, d) => (
                <div key={d} className="mb-2 flex items-center gap-3">
                  <span className="w-32 text-xs" style={{ color: 'var(--text-2)' }}>{dim}</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      className="h-6 w-6 rounded-full border text-[10px] font-semibold transition"
                      style={{
                        background: (rates?.[d] ?? 0) >= n ? 'var(--accent)' : 'transparent',
                        borderColor: 'var(--border)',
                        color: (rates?.[d] ?? 0) >= n ? '#fff' : 'var(--text-3)',
                      }}
                      onClick={() => setScores((sc) => ({ ...sc, [i]: setScoreAt(sc[i], d, n) }))}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <button
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              style={{ background: 'var(--accent)', opacity: rates ? 1 : 0.5 }}
              disabled={!rates}
              onClick={() => {
                setI(i + 1)
              }}
            >
              {i === deck.length - 1 ? 'Finish → report' : 'Next question →'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function setScoreAt(cur: number[] | undefined, dim: number, val: number): number[] {
  const base = [...(cur ?? [0, 0, 0, 0])]
  base[dim] = val
  return base
}

function computeReport(deck: DeckItem[], scores: Record<number, number[]>): { weak: [string, number][] } {
  const byTopic: Record<string, number[]> = {}
  deck.forEach((d, qIdx) => {
    const sc = scores[qIdx]
    if (!sc) return
    byTopic[d.topic] = [...(byTopic[d.topic] ?? []), ...sc]
  })
  const weak = Object.entries(byTopic)
    .filter(([, vals]) => vals.reduce((a, b) => a + b, 0) / vals.length < 3.5)
    .map(([topic, vals]): [string, number] => [topic, vals.reduce((a, b) => a + b, 0) / vals.length])
    .sort((a, b) => a[1] - b[1])
  return { weak }
}

function lessonIdByTopic(track: Track, topic: string): string | undefined {
  return trackLessons(track).find((l) => l.title === topic)?.id
}
