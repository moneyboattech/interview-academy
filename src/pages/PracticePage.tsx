import { useState } from 'react'
import { useHashRoute } from '@/lib/router'
import { questionsFor, tracks } from '@/data'
import { QuizEngine } from '@/components/quizzes/QuizEngine'

export function PracticePage() {
  const { params, navigate } = useHashRoute()
  const [trackId, setTrackId] = useState(params.get('track') ?? 'azure')
  const [moduleId, setModuleId] = useState(params.get('module') ?? 'all')
  const [runKey, setRunKey] = useState(0)

  const track = tracks.find((t) => t.id === trackId)!
  const questions = questionsFor(track.id, moduleId === 'all' ? undefined : moduleId)
  const [simulate, setSimulate] = useState(false)

  return (
    <div className="anim-fade-up">
      <h1 className="text-2xl font-bold tracking-tight">Practice</h1>
      <p className="mt-1 mb-6 text-sm" style={{ color: 'var(--text-3)' }}>
        Module quizzes, mixed revision and timed interview simulation. Nothing is revealed until you submit.
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
        <select
          className="rounded-lg border px-3 py-1.5 text-sm"
          style={{ background: 'var(--bg-inset)' }}
          value={trackId}
          onChange={(e) => {
            setTrackId(e.target.value as typeof trackId)
            setModuleId('all')
          }}
        >
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>{t.title}</option>
          ))}
        </select>
        <select
          className="rounded-lg border px-3 py-1.5 text-sm"
          style={{ background: 'var(--bg-inset)' }}
          value={moduleId}
          onChange={(e) => setModuleId(e.target.value)}
        >
          <option value="all">✦ Mixed — all modules</option>
          {track.modules.map((m, i) => (
            <option key={m.id} value={m.id}>Module {i + 1}: {m.title}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
          <input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} /> Interview simulation (feedback at end)
        </label>
        <button
          className="ml-auto rounded-lg px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          style={{ background: 'var(--accent)' }}
          onClick={() => setRunKey((k) => k + 1)}
        >
          ↻ New run
        </button>
      </div>

      {questions.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-3)' }}>
          No questions in this selection yet — quizzes land with each module.
        </p>
      ) : (
          <QuizEngine
            key={`${trackId}-${moduleId}-${simulate}-${runKey}`}
            questions={questions}
            scoreKey={`${trackId}:${moduleId}`}
            scoreLabel={simulate
              ? 'Interview simulation'
              : moduleId === 'all'
                ? `${track.short} mixed revision quiz`
                : `${track.short} · ${track.modules.find((m) => m.id === moduleId)?.title ?? moduleId}`}
            simulate={simulate}
          />
      )}
      <nav className="mt-6 text-xs">
        <button className="underline" style={{ color: 'var(--text-3)' }} onClick={() => navigate('/dashboard')}>
          ← Back to dashboard
        </button>
      </nav>
    </div>
  )
}
