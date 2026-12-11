import type { Track, QuizQuestion } from '@/types'
import { azureModules } from '@/data/azure/azure'
import { dataModules } from '@/data/data/data'
import { dotnetModules } from '@/data/dotnet/dotnet'
import { azureQuiz, dataQuiz, dotnetQuiz } from '@/data/quiz'

export const tracks: { id: Track['id']; title: string; short: string; blurb: string; modules: Track['modules'] }[] = [
  {
    id: 'azure',
    title: 'Azure Cloud Engineering',
    short: 'Azure',
    blurb: 'Compute, networking, security, messaging and reliability — as used in real production architecture.',
    modules: azureModules,
  },
  {
    id: 'data',
    title: 'Data Engineering',
    short: 'Data Eng',
    blurb: 'Warehouse modelling, Spark internals, Kafka streaming, file formats and pipeline design.',
    modules: dataModules,
  },
  {
    id: 'dotnet',
    title: '.NET Core Backend',
    short: '.NET',
    blurb: 'C# internals, async, ASP.NET Core, DI, EF Core, production engineering and architecture.',
    modules: dotnetModules,
  },
]

export const allQuestions: QuizQuestion[] = [...azureQuiz, ...dataQuiz, ...dotnetQuiz]

export function questionsFor(trackId: Track['id'], module?: string): QuizQuestion[] {
  return allQuestions.filter((q) => q.track === trackId && (!module || q.module === module))
}

export function trackLessons(t: Track | { modules: Track['modules'] }) {
  return t.modules.flatMap((m) => m.lessons)
}

/** flat list of every lesson id across all tracks, in curriculum order */
export const allLessonIds: string[] = tracks.flatMap((t) => trackLessons(t).map((l) => l.id))

export function findLesson(id: string): { track: Track; lesson: Lesson; module: Module } | null {
  for (const t of tracks) {
    for (const m of t.modules) {
      const l = m.lessons.find((x) => x.id === id)
      if (l) return { track: t as Track, lesson: l, module: m }
    }
  }
  return null
}

import type { Lesson, Module } from '@/types'
