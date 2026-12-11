import { useEffect, useRef, useState } from 'react'

/**
 * SteppedFlow — the workhorse diagram engine. Renders each stage as a labelled
 * node connected in sequence; user steps through with controls or autoplay, the
 * active node lights up and the stage narration is shown below.
 *
 * Step: { node, packet?, narration, detail? }
 */
export interface Step {
  node: string
  /** small packet badge shown on the active node, e.g. "HTTPS", "event" */
  packet?: string
  narration: string
  detail?: string
}

export function SteppedFlow({
  steps,
  autoplayMs = 2600,
  layout = 'wrap',
  title,
}: {
  steps: Step[]
  autoplayMs?: number
  /** wrap: flow left-to-right wrapping; column: vertical list; single: compact */
  layout?: 'wrap' | 'column' | 'single'
  title?: string
}) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (playing && autoplayMs) {
      timer.current = window.setInterval(() => {
        setI((n) => {
          if (n >= steps.length - 1) {
            setPlaying(false)
            return n
          }
          return n + 1
        })
      }, autoplayMs)
    }
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [playing, autoplayMs, steps.length])

  const stage = steps[i]

  return (
    <div className="my-5 rounded-xl border p-4" style={{ background: 'var(--bg-panel)' }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
          {title ?? 'Interactive walkthrough'} · step {i + 1}/{steps.length}
        </div>
        <div className="flex gap-1.5">
          <button
            className="rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-70"
            style={{ background: 'var(--bg-inset)' }}
            onClick={() => {
              setI(0)
              setPlaying(false)
            }}
          >
            ⟲
          </button>
          <button
            className="rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-70"
            style={{ background: 'var(--bg-inset)', opacity: i === 0 ? 0.4 : 1 }}
            onClick={() => setI((n) => Math.max(0, n - 1))}
            disabled={i === 0}
          >
            ←
          </button>
          <button
            className="rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-70"
            style={{ background: 'var(--bg-inset)', opacity: i === steps.length - 1 ? 0.4 : 1 }}
            onClick={() => setI((n) => Math.min(steps.length - 1, n + 1))}
            disabled={i === steps.length - 1}
          >
            →
          </button>
          <button
            className="rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-70"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? '⏸' : '▶'}
          </button>
        </div>
      </div>

      <div
        className={
          layout === 'column'
            ? 'flex flex-col items-stretch gap-0'
            : layout === 'single'
              ? 'flex items-center gap-0 overflow-x-auto'
              : 'flex flex-wrap items-center gap-y-3'
        }
      >
        {steps.map((step, k) => {
          const active = k === i
          const done = k < i
          return (
            <div key={k} className="flex items-center" style={layout === 'column' ? { flexDirection: 'column', alignItems: 'stretch' } : undefined}>
              <button
                onClick={() => setI(k)}
                className="group flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all duration-300"
                style={{
                  background: active ? 'var(--accent-soft)' : done ? 'var(--bg-inset)' : 'var(--bg-panel)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : done ? 'var(--text-2)' : 'var(--text-3)',
                  fontWeight: active ? 650 : 500,
                  boxShadow: active ? '0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent)' : 'none',
                  cursor: 'pointer',
                }}
              >
                {done && <span style={{ color: 'var(--accent)' }}>✓</span>}
                {step.packet && (
                  <span
                    className="pulse-soft rounded px-1.5 py-0.5 text-[10px] font-medium"
                    style={{ background: active ? 'var(--accent)' : 'var(--bg-inset)', color: active ? '#fff' : 'var(--text-3)' }}
                  >
                    {step.packet}
                  </span>
                )}
                {step.node}
              </button>
              {k < steps.length - 1 && (
                <span
                  style={{
                    display: 'block',
                    width: layout === 'column' ? 0 : 16,
                    height: layout === 'column' ? 14 : 1,
                    margin: layout === 'column' ? undefined : '0 4px',
                    borderLeft: layout === 'column' ? '1px dashed var(--border)' : undefined,
                    background: layout === 'column' ? undefined : done ? 'var(--accent)' : 'var(--border)',
                  }}
                />
              )}
            </div>
          )
        })}
      </div>

      <div
        className="anim-fade-up mt-4 rounded-lg p-3"
        style={{ background: 'var(--bg-inset)', lineHeight: 1.6 }}
        key={i}
      >
        <div className="mb-1 text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {stage.narration}
        </div>
        {stage.detail && <div className="text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>{stage.detail}</div>}
      </div>
    </div>
  )
}
