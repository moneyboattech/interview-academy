import { useState } from 'react'

/**
 * PickerSim — a decision game used by several lessons. The user is given a
 * scenario, picks one of the options, and gets instant feedback + explanation.
 * Data-driven, so any "which service would you choose?" lesson reuses it.
 */
export interface PickerScenario {
  scenario: string
  correct: number
  explanation: string
  /** per-option rejection reasons (index-aligned with options) */
  wrong?: Record<number, string>
}

export function PickerSim({
  options,
  scenarios,
  title = 'Choose the right service',
}: {
  options: string[]
  scenarios: PickerScenario[]
  title?: string
}) {
  const [idx, setIdx] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState<number[]>([])
  const scenario = scenarios[idx]
  const answered = pick !== null
  const correct = answered && pick === scenario.correct

  return (
    <div className="my-5 rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
          {title} · {idx + 1}/{scenarios.length}
        </div>
        <div className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
          correct {score}/{scenarios.length}
        </div>
      </div>

      <div className="mb-4 rounded-lg p-3 text-sm leading-relaxed" style={{ background: 'var(--bg-inset)', color: 'var(--text-2)' }}>
        {scenario.scenario}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((op, k) => {
          const isPick = answered && pick === k
          const isCorrect = k === scenario.correct
          const reveal = answered && (isCorrect || isPick)
          return (
            <button
              key={k}
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition"
              style={{
                background: reveal ? (isCorrect ? 'color-mix(in srgb, #16a34a 10%, var(--bg-panel))' : 'color-mix(in srgb, #dc2626 10%, var(--bg-panel))') : 'var(--bg-panel)',
                borderColor: reveal ? (isCorrect ? '#16a34a' : isPick ? '#dc2626' : 'var(--border)') : 'var(--border)',
                color: 'var(--text)',
                cursor: answered ? 'default' : 'pointer',
                textAlign: 'left',
              }}
              onClick={() => {
                if (answered) return
                setPick(k)
                setDone((d) => [...d, idx])
                if (k === scenario.correct) setScore((s) => s + 1)
              }}
            >
              <span>{op}</span>
              {reveal && <span className="ml-2">{isCorrect ? '✅' : '❌'}</span>}
            </button>
          )
        })}
      </div>

      {answered && (
        <div className="anim-fade-up mt-4 rounded-lg p-3 text-sm leading-relaxed" style={{ background: 'var(--accent-soft)', color: 'var(--text-2)' }}>
          <strong style={{ color: correct ? '#16a34a' : '#dc2626' }}>{correct ? 'Correct. ' : 'Not quite. '}</strong>
          {scenario.explanation}
          {correct ? '' : scenario.wrong?.[pick as number] ? <> Your pick: {scenario.wrong[pick as number]}</> : ''}
        </div>
      )}

      <div className="mt-3 flex justify-end">
        <button
          className="rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-70"
          style={{ background: 'var(--bg-inset)' }}
          onClick={() => {
            const next = (idx + 1) % scenarios.length
            setIdx(next)
            setPick(null)
          }}
        >
          {done.length === scenarios.length ? '↻ Restart' : 'Next scenario →'}
        </button>
      </div>
    </div>
  )
}
