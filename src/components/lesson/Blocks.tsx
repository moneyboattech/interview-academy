import { useState, type ReactNode } from 'react'
import type { LessonBlock } from '@/types'
import { diagramRegistry } from '@/lib/components'
import { SteppedFlow } from '@/components/diagrams/SteppedFlow'
import { PickerSim } from '@/components/diagrams/PickerSim'
import { ClickTree } from '@/components/diagrams/ClickTree'

export function BlockView({ block }: { block: LessonBlock }) {
  switch (block.type) {
    case 'p':
      return <p className="my-3 leading-relaxed" style={{ color: 'var(--text-2)' }}>{block.text}</p>
    case 'h':
      return <h3 className="mt-7 mb-2 text-base font-semibold">{block.text}</h3>
    case 'list':
      return block.ordered ? (
        <ol className="my-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {block.items.map((t, i) => <li key={i}>{t}</li>)}
        </ol>
      ) : (
        <ul className="my-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {block.items.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      )
    case 'code':
      return (
        <figure className="my-4">
          {block.caption && (
            <figcaption className="mb-1 text-xs" style={{ color: 'var(--text-3)' }}>{block.caption}</figcaption>
          )}
          <pre
            className="overflow-x-auto rounded-xl border p-3.5 text-[12.5px] leading-relaxed"
            style={{ background: 'var(--code-bg)', borderColor: 'var(--code-border)', fontFamily: 'var(--font-mono)' }}
          >
            <code style={{ color: 'var(--text-2)' }}>{block.code}</code>
          </pre>
        </figure>
      )
    case 'callout': {
      const tones: Record<string, { icon: string; color: string }> = {
        tip: { icon: '💡', color: '#0e7490' },
        warn: { icon: '⚠️', color: '#b45309' },
        why: { icon: '❓', color: '#7c3aed' },
        compare: { icon: '⚖️', color: '#475569' },
      }
      const t = tones[block.tone]
      return (
        <aside
          className="my-4 rounded-xl border-l-4 p-3.5 text-sm leading-relaxed"
          style={{ background: 'var(--bg-inset)', borderColor: t.color, color: 'var(--text-2)' }}
        >
          <strong style={{ color: 'var(--text)' }}>{t.icon} {block.title ?? (block.tone === 'why' ? 'Why this exists' : 'Note')}</strong>
          <div className="mt-1">{block.text}</div>
        </aside>
      )
    }
    case 'table':
      return (
        <div className="my-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} className="border-b px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-3)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} style={{ background: i % 2 ? 'var(--bg-inset)' : 'transparent' }}>
                  {row.map((cell, j) => (
                    <td key={j} className="border-b px-3 py-2 align-top leading-snug" style={{ color: 'var(--text-2)' }}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {block.caption && <div className="mt-1 text-xs" style={{ color: 'var(--text-3)' }}>{block.caption}</div>}
        </div>
      )
    case 'steps':
      return (
        <OrderedSteps steps={block.steps} title={block.title} />
      )
    case 'analogy':
      return (
        <div className="my-4 rounded-xl p-4 text-sm italic leading-relaxed" style={{ background: 'var(--accent-soft)', color: 'var(--text-2)' }}>
          🔭 <strong style={{ color: 'var(--text)', fontStyle: 'normal' }}>Analogy.</strong> {block.text}
        </div>
      )
    case 'diagram': {
      const C = diagramRegistry[block.id] ?? SteppedFlow
      return <C {...(block.props as Record<string, unknown> ?? {})} title={block.title} />
    }
    case 'picker': {
      const C = diagramRegistry['picker']
      return <C {...(block.props as Record<string, unknown> ?? {})} title={block.title} />
    }
    case 'compare':
      return (
        <aside className="my-4 rounded-xl border-l-4 p-3.5 text-sm leading-relaxed" style={{ background: 'var(--bg-inset)', borderColor: '#475569', color: 'var(--text-2)' }}>
          <strong style={{ color: 'var(--text)' }}>⚖️ {block.title ?? 'Compare'}</strong>
          <div className="mt-1">{block.text}</div>
        </aside>
      )
    case 'qa':
      return <InlineQA question={block.question} answer={block.answer} />
    case 'kata':
      return <MissingKata />
    default:
      return null
  }
}

function OrderedSteps({ steps, title }: { steps: ({ title?: string; detail: string; node?: string; packet?: string; narration?: string })[]; title?: string }) {
  return (
    <div className="my-4">
      {title && <h4 className="mb-2 text-sm font-semibold">{title}</h4>}
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-sm leading-relaxed">
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {i + 1}
            </span>
            <span style={{ color: 'var(--text-2)' }}>
              <strong style={{ color: 'var(--text)' }}>{s.title ?? s.node ?? ''}</strong> — {s.detail}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function InlineQA({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="my-4 rounded-xl border p-4">
      <div className="mb-2 text-sm font-semibold">🎤 {question}</div>
      {!open ? (
        <button
          className="rounded-lg px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          onClick={() => setOpen(true)}
        >
          Reveal answer
        </button>
      ) : (
        <div className="anim-fade-up text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {answer}
        </div>
      )}
    </div>
  )
}

function MissingKata() {
  return <div className="my-4 rounded-xl border border-dashed p-4 text-sm" style={{ color: 'var(--text-3)' }}>Playground not wired for this lesson yet.</div>
}

export function LessonSectionsView({ sections }: { sections: { id: string; title: string; blocks: LessonBlock[] }[] }) {
  return (
    <>
      {sections.map((s) => (
        <section key={s.id} id={s.id} data-target={s.id} data-block-sections="1">
          <SectionTitle title={s.title} />
          {s.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </section>
      ))}
    </>
  )
}

// Section headers keep lessons scannable without shouting
export function SectionTitle({ children, title }: { children?: ReactNode; title?: string }) {
  return (
    <div className="mb-1 mt-9 flex items-center gap-2">
      <span className="h-px w-5" style={{ background: 'var(--accent)' }} />
      <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text)' }}>
        {title ?? children}
      </h2>
    </div>
  )
}

// silence unused imports when used through registry only
void PickerSim
void ClickTree
