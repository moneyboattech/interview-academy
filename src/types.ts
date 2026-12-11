// ─── Content model ───────────────────────────────────────────────────────────

export type Priority = 'must' | 'good' | 'skip'

/** A lesson is an ordered sequence of typed blocks. */
export type LessonBlock =
  | { type: 'p'; text: string }
  | { type: 'h'; text: string; anchor?: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'code'; lang: string; code: string; caption?: string }
  | { type: 'callout'; tone: 'tip' | 'warn' | 'why' | 'compare'; title?: string; text: string }
  | { type: 'table'; headers: string[]; rows: string[][]; caption?: string }
  | { type: 'steps'; title?: string; steps: { title?: string; detail: string; node?: string; packet?: string; narration?: string }[] }
  | { type: 'analogy'; text: string }
  | { type: 'diagram'; id: string; props?: Record<string, unknown>; title?: string }
  | { type: 'qa'; question: string; answer: string } // in-lesson inline Q (hidden until revealed)
  | { type: 'compare'; title?: string; text: string }
  | { type: 'picker'; props: Record<string, unknown>; title?: string }
  | { type: 'kata' } // placeholder for registered playground component

export interface LessonSection {
  id: string
  title: string
  blocks: LessonBlock[]
}

export interface LessonInterviewQ {
  question: string
  /** short answer outline (revealed) */
  answer: string
  explanation: string
  /** what interviewer is testing */
  testing: string
  commonWrong: string
  kind: 'concept' | 'scenario' | 'followup'
}

export interface Lesson {
  id: string
  title: string
  priority: Priority
  minutes: number
  /** one-paragraph analogy up front */
  summary: string
  /** structured sections (Simple explanation → internals → playground etc) */
  sections: LessonSection[]
  /** 5 key takeaways */
  takeaways: string[]
  terminology: { term: string; def: string }[]
  mentalModel: string
  thirtySecondAnswer: string
  interview: LessonInterviewQ[] // 3 concept + 2 scenario + 1 followup
  /** id of registered playground component, if any */
  playground?: string
  /** optional official-doc source links */
  sources?: { label: string; url: string }[]
}

export interface Module {
  id: string
  title: string
  blurb: string
  lessons: Lesson[]
}

export interface Track {
  id: 'azure' | 'data' | 'dotnet'
  title: string
  short: string
  colorToken?: string
  blurb: string
  modules: Module[]
}

/** Diagram props are declared per diagram, validated at runtime. */

// ─── Quiz model ──────────────────────────────────────────────────────────────

export type QuizQuestion =
  | { id: string; track: Track['id']; module: string; topic: string; difficulty: 1 | 2 | 3; type: 'mc'; question: string; options: string[]; correct: number; why: string; whyNot: string[] }
  | { id: string; track: Track['id']; module: string; topic: string; difficulty: 1 | 2 | 3; type: 'multi'; question: string; options: string[]; correct: number[]; why: string; whyNot: string[] }
  | { id: string; track: Track['id']; module: string; topic: string; difficulty: 1 | 2 | 3; type: 'order'; question: string; items: string[]; /** indices of items in correct order */ correct: number[]; why: string; whyNot: string[] }
  | { id: string; track: Track['id']; module: string; topic: string; difficulty: 1 | 2 | 3; type: 'short'; question: string; keyPoints: string[]; sampleAnswer: string; why: string; whyNot: string[] }

export interface QuizBank {
  questions: QuizQuestion[]
}

// ─── Progress model (persisted) ─────────────────────────────────────────────

export const CONFIDENCE = ['not-learned', 'learning', 'understood', 'needs-revision', 'mastered'] as const
export type Confidence = (typeof CONFIDENCE)[number]

export interface ProgressState {
  version: number
  completedLessons: string[]
  quizResults: { questionId: string; correct: boolean; at: string }[]
  moduleQuizScores: Record<string, { score: number; total: number; at: string }>
  confidence: Record<string, Confidence>
  /** spaced-repetition: lessonId -> { stage, due } */
  revision: Record<string, { stage: number; due: string }>
  bookmarks: string[]
  streak: { lastDay: string; count: number }
  lastLesson: string | null
  interviewSessions: Record<string, { at: string; rubric: Record<string, number[]>; weakTopics: string[] }>
}

export const SPACED_INTERVALS_DAYS = [0, 1, 3, 7, 14]
