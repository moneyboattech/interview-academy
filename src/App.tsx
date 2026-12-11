import { Shell } from '@/components/layout/Shell'
import { useHashRoute } from '@/lib/router'
import { Dashboard } from '@/pages/Dashboard'
import { TrackPage } from '@/pages/TrackPage'
import { LessonPage } from '@/pages/LessonPage'
import { PracticePage } from '@/pages/PracticePage'
import { RevisionPage } from '@/pages/RevisionPage'
import { BookmarksPage } from '@/pages/BookmarksPage'
import { InterviewPage } from '@/pages/InterviewPage'

function Inner() {
  const { path } = useHashRoute()

  let page: React.ReactNode
  if (path === '/' || path === '/dashboard') page = <Dashboard navigate={() => {}} />
  else if (path.startsWith('/track/')) page = <TrackPage trackId={path.split('/')[2] as never} />
  else if (path.startsWith('/lesson/')) page = <LessonPage lessonId={decodeURIComponent(path.split('/')[2] ?? '')} />
  else if (path.startsWith('/practice')) page = <PracticePage />
  else if (path === '/interview') page = <InterviewPage />
  else if (path === '/revision') page = <RevisionPage />
  else if (path === '/bookmarks') page = <BookmarksPage />
  else page = <Dashboard navigate={() => {}} />

  return <Shell>{page}</Shell>
}

export default function App() {
  return <Inner />
}
