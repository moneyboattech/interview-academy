import { useMemo, useState } from 'react'
import type { QuizQuestion } from '@/types'
import { progress, recordQuiz, useProgress } from '@/lib/storage'

/**
 * QuizEngine — a run of questions in sequence. Nothing is revealed before the
 * answer is submitted; after submit, correct/incorrect marking with rationale.
 * Every answer is persisted to progress; on finish, scores are stored.
 * simulate = true (interview mode) postpones all feedback to the results screen.
 */
export function QuizEngine({
  questions,
  scoreKey,
  scoreLabel = 'Module quiz',
  simulate = false,
  onFinished,
}: {
  questions: QuizQuestion[]
  /** persistence key, e.g. "azure:m1" */
  scoreKey: string
  scoreLabel?: string
  simulate?: boolean
  onFinished?: (correct: number, total: number) => void
}) {
  useProgress() // re-render when progress store updates
  const deck = useMemo(() => shuffle(questions).slice(0, Math.max(questions.length, 1)), [questions])
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number[] | string>>({})
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({})
  const [finished, setFinished] = useState(false)

  const q = deck[i]
  const answered = answers[q.id] ?? (q.type === 'short' ? '' : [])
  const revealed = !!submitted[q.id] || (simulate && finished)

  const submittedCount = Object.keys(submitted).length
  const submittedAny = submittedCount > 0

  function submit() {
    setSubmitted((s) => ({ ...s, [q.id]: true }))
    progress.set((s) => {
      s.quizResults = [...s.quizResults.slice(-499), { questionId: q.id, correct: isCorrect(q, answers[q.id]), at: new Date().toISOString() }]
    })
  }

  function finish() {
    setFinished(true)
    const right = deck.filter((qq) => submitted[qq.id] && isCorrect(qq, answers[qq.id])).length
    const wrong = deck.filter((qq) => submitted[qq.id]).length - right
    recordQuiz(scoreKey, right, Math.max(0, wrong))
    onFinished?.(right, deck.length)
  }

  const showResults = finished || (!simulate && submittedAny && submittedCount >= deck.length)

  return (
    <section className="rounded-xl border p-5" style={{ background: 'var(--bg-panel)' }}>
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm font-semibold">{scoreLabel}</div>
        <div className="text-xs" style={{ color: 'var(--text-3)' }}>
          {simulate ? 'Interview simulation — feedback at the end' : `Question ${i + 1}/${deck.length}`}
          {' · '}difficulty {'●'.repeat(q.difficulty)}
        </div>
      </div>

      <QuestionView q={q} value={answered as never} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} revealed={revealed} />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {!revealed && !finished ? (
          <button
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            style={{ background: 'var(--accent)' }}
            onClick={submit}
          >
            Submit answer
          </button>
        ) : (
          <span className="text-xs" style={{ color: completedAll(submitted, deck) && !simulate ? 'var(--text-3)' : 'var(--text-3)' }}>
            submitted
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            className="rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-70"
            style={{ background: 'var(--bg-inset)', opacity: i === 0 ? 0.4 : 1 }}
            onClick={() => setI((n) => Math.max(0, n - 1))}
            disabled={i === 0}
          >
            ←
          </button>
          {i < deck.length - 1 && (
            <button
              className="rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-70"
              style={{ background: 'var(--bg-inset)' }}
              onClick={() => setI(i + 1)}
            >
              Next →
            </button>
          )}
          {i === deck.length - 1 && submittedAny && !finished && (
            <button
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
              style={{ background: 'var(--accent)' }}
              onClick={finish}
            >
              Finish & see results →
            </button>
          )}
        </div>
      </div>

      {showResults && <Results deck={deck} completed={submitted} answers={answers} retake={() => {
        setAnswers({})
        setSubmitted({})
        setFinished(false)
        setI(0)
      }} />}
    </section>
  )
}

function QuestionView({
  q,
  value,
  onChange,
  revealed,
}: {
  q: QuizQuestion
  value: number[] | string
  onChange: (v: number[] | string) => void
  revealed: boolean
}) {
  if (q.type === 'mc') {
    return (
      <>
        <p className="mb-3 text-sm font-medium leading-relaxed">{q.question}</p>
        <div className="space-y-2">
          {q.options.map((op, k) => {
            const selected = (value as number[]).includes(k)
            const state = revealed ? (k === q.correct ? 'correct' : selected ? 'wrong' : 'idle') : selected ? 'selected' : 'idle'
            return <OptionRow key={k} label={op} state={state} multi={false} onClick={() => !revealed && onChange([k])} />
          })}
        </div>
        {revealed && <FeedbackBlock q={q} correct={(value as number[])[0] === q.correct} />}
      </>
    )
  }
  if (q.type === 'multi') {
    const sel = value as number[]
    return (
      <>
        <p className="mb-1 text-sm font-medium leading-relaxed">{q.question}</p>
        <p className="mb-3 text-xs" style={{ color: 'var(--text-3)' }}>Select all that apply.</p>
        <div className="space-y-2">
          {q.options.map((op, k) => {
            const selected = sel.includes(k)
            const isCorrect = q.correct.includes(k)
            const state = revealed ? (isCorrect ? 'correct' : selected ? 'wrong' : 'idle') : selected ? 'selected' : 'idle'
            return <OptionRow key={k} label={op} state={state} multi onClick={() => !revealed && onChange(toggle(sel, k))} />
          })}
        </div>
        {revealed && (
          <FeedbackBlock
            q={q}
            correct={arraysEqual(normalize(sel), normalize(q.correct))}
            extra={{
              correctText: q.correct.map((c) => q.options[c]).join(', '),
            }}
          />
        )}
      </>
    )
  }
  if (q.type === 'order') {
    const placed = value as unknown as string[]
    return (
      <>
        <p className="mb-3 text-sm font-medium leading-relaxed">{q.question}</p>
        <StackOrder pool={q.items} value={placed} revealed={revealed} onChange={(v) => onChange(v as unknown as number[] | string)} />
        {revealed && (
          <FeedbackBlock
            q={q}
            correct={arraysEqual((value as unknown as string[]).map((s) => q.items.indexOf(s)), q.correct)}
            extra={{ order: q.correct.map((ci) => q.items[ci]).join(' → ') }}
          />
        )}
      </>
    )
  }
  // short answer
  const text = (value as string) ?? ''
  const hits = q.keyPoints.filter((kp) => fuzzyHit(text, kp))
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return (
    <>
      <p className="mb-3 text-sm font-medium leading-relaxed">{q.question}</p>
      <textarea
        className="w-full rounded-lg border p-3 text-sm leading-relaxed"
        style={{ background: 'var(--code-bg)', minHeight: 110 }}
        placeholder="Answer in your own words…"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        readOnly={revealed}
      />
      <div className="mt-1 text-[11px]" style={{ color: 'var(--text-3)' }}>{words} words</div>
      {revealed && (
        <FeedbackBlock
          q={q}
          correct={hits.length / q.keyPoints.length >= 0.6}
          extra={{
            note: 'Short answers are graded by matching key points with plain text matching — treat this as a guide, not an expert evaluation.',
            keyPoints: `Key points (${hits.length}/${q.keyPoints.length} matched): ${q.keyPoints.join(' · ')}`,
            sampleAnswer: q.sampleAnswer,
          }}
        />
      )}
    </>
  )
}

function StackOrder({
  pool,
  value,
  revealed,
  onChange,
}: {
  pool: string[]
  value: string[]
  revealed: boolean
  onChange: (v: string[]) => void
}) {
  const remaining = pool.filter((s) => !value.includes(s))
  return (
    <div className="space-y-3">
      <div className="min-h-10 space-y-1.5 rounded-lg border border-dashed p-2">
        {value.map((s, k) => (
          <div key={`${s}-${k}`} className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <span><strong>{k + 1}.</strong> {s}</span>
            {!revealed && (
              <button className="ml-2 opacity-60 hover:opacity-100" onClick={() => onChange(value.filter((x) => x !== s))}>
                remove
              </button>
            )}
          </div>
        ))}
        {!value.length && <div className="p-2 text-center text-xs" style={{ color: 'var(--text-3)' }}>Click items below to place them in order…</div>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {remaining.map((s) => (
          <button
            key={s}
            className="rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-70"
            style={{ background: 'var(--bg-inset)' }}
            onClick={() => !revealed && onChange([...value, s])}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function OptionRow({ label, state, multi, onClick }: { label: string; state: string; multi: boolean; onClick: () => void }) {
  const styles: Record<string, { border?: string; color?: string; bg?: string; mark?: string; markBg?: string }> = {
    idle: {},
    selected: { border: 'var(--accent)', color: 'var(--accent)', bg: 'var(--accent-soft)', mark: '✓' },
    correct: { border: '#16a34a', bg: 'color-mix(in srgb, #16a34a 10%, transparent)', mark: '✓', markBg: '#16a34a' },
    wrong: { border: '#dc2626', bg: 'color-mix(in srgb, #dc2626 10%, transparent)', mark: '✗', markBg: '#dc2626' },
  }
  const s = styles[state] ?? {}
  return (
    <button
      className="flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition"
      style={{
        background: s.bg ?? 'transparent',
        borderColor: s.border ?? 'var(--border)',
        color: s.color ?? 'var(--text-2)',
        cursor: state === 'idle' || state === 'selected' ? 'pointer' : 'default',
      }}
      onClick={onClick}
    >
      <span
        className="flex h-4 w-4 shrink-0 items-center justify-center text-[9px] font-bold"
        style={{
          border: `1.5px solid ${s.border ?? 'var(--border)'}`,
          borderRadius: multi ? 3 : 99,
          color: s.mark ? (s.markBg ?? 'transparent') : 'transparent',
        }}
      >
        {s.mark ? s.mark : ''}
      </span>
      <span className="leading-snug">{label}</span>
    </button>
  )
}

function FeedbackBlock({
  q,
  correct,
  extra,
}: {
  q: QuizQuestion
  correct: boolean
  extra?: { correctText?: string; order?: string; keyPoints?: string; sampleAnswer?: string; note?: string }
}) {
  return (
    <div className="anim-fade-up mt-4 rounded-lg p-3.5 text-sm leading-relaxed" style={{ background: 'var(--bg-inset)' }}>
      <div className="font-semibold" style={{ color: correct ? '#16a34a' : '#dc2626' }}>
        {correct ? '✓ Correct' : '✗ Incorrect'}
      </div>
      {extra?.note && <div className="mt-1 text-[11px]" style={{ color: 'var(--text-3)' }}>{extra.note}</div>}
      <div className="mt-1.5" style={{ color: 'var(--text-2)' }}>{q.why}</div>
      <div className="mt-1.5 text-xs" style={{ color: 'var(--text-3)' }}>
        <strong>Why the other options fail:</strong> {q.whyNot.join(' · ')}
      </div>
      {extra?.order && (
        <div className="mt-1.5 text-xs" style={{ color: 'var(--text-3)' }}>
          <strong>Correct order:</strong> {extra.order}
        </div>
      )}
      {q.type === 'short' && (
        <div className="mt-2 space-y-1.5">
          <div className="text-xs" style={{ color: 'var(--text-2)' }}>
            <strong>Key points:</strong> {q.keyPoints.map((kp) => `• ${kp}`).join(' ')}
          </div>
          <div className="text-xs" style={{ color: 'var(--text-2)' }}>
            <strong>Strong sample answer:</strong> {q.sampleAnswer}
          </div>
        </div>
      )}
    </div>
  )
}

function Results({
  deck,
  completed,
  answers,
  retake,
}: {
  deck: QuizQuestion[]
  completed: Record<string, boolean>
  answers: Record<string, number[] | string>
  retake: () => void
}) {
  const right = deck.filter((q) => completed[q.id] && isCorrect(q, answers[q.id])).length
  const answeredCount = Object.keys(completed).length
  const pct = Math.round((right / deck.length) * 100)
  return (
    <div className="anim-fade-up mt-6 rounded-xl border p-4">
      <div className="text-sm font-bold" style={{ color: pct >= 70 ? '#16a34a' : pct >= 40 ? '#b45309' : '#dc2626' }}>
        Score: {right}/{deck.length} ({pct}%){' '}
        {pct >= 70 ? '— solid' : pct >= 40 ? '— review the weak questions' : '— revisit the lesson before retaking'}
      </div>
      {answeredCount < deck.length && (
        <div className="mt-1 text-xs" style={{ color: 'var(--text-3)' }}>
          You answered {answeredCount} of {deck.length} — unanswered questions count as skipped.
        </div>
      )}

      <div className="mt-3 space-y-1 text-xs" style={{ color: 'var(--text-3)' }}>
        {deck.map((q) => {
          const ok = completed[q.id] && isCorrect(q, answers[q.id])
          return (
            <div key={q.id}>
              {completed[q.id] ? (ok ? '✓' : '✗') : '•'} {q.topic || q.id}
            </div>
          )
        })}
      </div>

      <button className="mt-3 rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-70" style={{ background: 'var(--bg-inset)' }} onClick={retake}>
        ↻ Retake — order is randomised
      </button>
    </div>
  )
}

// ─── helpers ────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let k = a.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1))
    ;[a[j], a[k]] = [a[k], a[j]]
  }
  return a
}
function toggle(arr: number[], k: number): number[] {
  return arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]
}
function normalize(a: number[]): number[] {
  return [...a].sort((x, y) => x - y)
}
function arraysEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && normalize(a).every((v, i) => v === normalize(b)[i])
}
function fuzzyHit(text: string, kp: string): boolean {
  const t = text.toLowerCase()
  return t.includes(kp.toLowerCase().slice(0, Math.min(kp.length, 14)))
}
function isCorrect(q: QuizQuestion, v: number[] | string | undefined): boolean {
  if (v === undefined) return false
  switch (q.type) {
    case 'mc':
      return (v as number[])[0] === q.correct
    case 'multi':
      return arraysEqual(normalize(v as number[]), normalize(q.correct))
    case 'order':
      return arraysEqual((v as unknown as string[]).map((s) => q.items.indexOf(s)), q.correct)
    case 'short':
      return q.keyPoints.filter((kp) => fuzzyHit(v as string, kp)).length / q.keyPoints.length >= 0.6
  }
}
function completedAll(submitted: Record<string, boolean>, deck: QuizQuestion[]): boolean {
  return deck.every((q) => submitted[q.id])
}
