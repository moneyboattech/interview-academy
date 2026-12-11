import { useEffect, useState } from 'react'
import { CONFIDENCE, type Confidence, type ProgressState } from '@/types'

const KEY = 'eia-progress-v1'
const SPACED = [0, 1, 3, 7, 14]

function defaults(): ProgressState {
  return {
    version: 1,
    completedLessons: [],
    quizResults: [],
    moduleQuizScores: {},
    confidence: {},
    revision: {},
    bookmarks: [],
    streak: { lastDay: '', count: 0 },
    lastLesson: null,
    interviewSessions: {},
  }
}

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaults()
    const parsed = JSON.parse(raw)
    // versioned: reject stale shapes
    if (parsed?.version !== 1) return defaults()
    return { ...defaults(), ...parsed }
  } catch {
    return defaults()
  }
}

let state: ProgressState = load()
const listeners = new Set<() => void>()

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage unavailable — in-memory only */
  }
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function touchStreak() {
  const t = today()
  const s = state.streak
  if (s.lastDay === t) return
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  s.count = s.lastDay === y || !s.lastDay ? s.count + 1 : 1
  s.lastDay = t
}

export const progress = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
    listeners.delete(fn)
  }
  },
  set(mut: (s: ProgressState) => void) {
    state = { ...state }
    mut(state)
    state.streak = { ...state.streak }
    touchStreak()
    persist()
    listeners.forEach((l) => l())
  },
}

export function useProgress(): ProgressState {
  const [, force] = useState(0)
  useEffect(() => progress.subscribe(() => force((n) => n + 1)), [])
  return state
}

// ─── Derived helpers ─────────────────────────────────────────────────────────

export function completeLesson(id: string) {
  progress.set((s) => {
    if (!s.completedLessons.includes(id)) s.completedLessons.push(id)
    s.lastLesson = id
    if (!s.revision[id]) s.revision[id] = { stage: 0, due: today() }
    if (!s.confidence[id]) s.confidence[id] = 'learning'
  })
}

export function recordQuiz(lessonId: string, right: number, wrong: number) {
  progress.set((s) => {
    s.moduleQuizScores[lessonId] = { score: right, total: right + wrong, at: new Date().toISOString() }
    if (wrong > right) s.confidence[lessonId] = 'needs-revision'
  })
}

export function promoteReview(lessonId: string) {
  progress.set((s) => {
    const r = s.revision[lessonId] ?? { stage: 0, due: today() }
    const stage = Math.min(r.stage + 1, SPACED.length - 1)
    s.revision[lessonId] = { stage, due: new Date(Date.now() + SPACED[stage] * 86400000).toISOString().slice(0, 10) }
  })
}

export function demoteReview(lessonId: string) {
  progress.set((s) => {
    const r = s.revision[lessonId] ?? { stage: 0, due: today() }
    const stage = Math.max(r.stage - 1, 0)
    s.revision[lessonId] = { stage, due: new Date(Date.now() + SPACED[stage] * 86400000).toISOString().slice(0, 10) }
  })
}

export function setConfidence(lessonId: string, c: Confidence) {
  progress.set((s) => {
    s.confidence[lessonId] = c
  })
}

export function toggleBookmark(lessonId: string) {
  progress.set((s) => {
    s.bookmarks = s.bookmarks.includes(lessonId)
      ? s.bookmarks.filter((b) => b !== lessonId)
      : [...s.bookmarks, lessonId]
  })
}

export function isConfidence(v: string): v is Confidence {
  return (CONFIDENCE as readonly string[]).includes(v)
}

export function resetProgress() {
  state = defaults()
  persist()
  listeners.forEach((l) => l())
}
