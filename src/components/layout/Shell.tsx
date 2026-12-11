import { useState, useEffect, type ReactNode, createContext, useContext } from 'react'
import { Link, useHashRoute } from '@/lib/router'
import { tracks } from '@/data'
import { useProgress } from '@/lib/storage'

export function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('eia-theme') !== 'light'
    } catch {
      return true
    }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('eia-theme', dark ? 'dark' : 'light')
    } catch { /* sandboxed */ }
  }, [dark])
  return { dark, toggle: () => setDark((d) => !d) }
}

const DrawerCtx = createContext<() => void>(() => {})

export function Shell({ children }: { children: ReactNode }) {
  const { dark, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <DrawerCtx.Provider value={() => setOpen(false)}>
        <Sidebar dark={dark} toggle={toggle} open={open} />
      </DrawerCtx.Provider>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />
      )}
      <button
        className="fixed top-3 left-3 z-50 rounded-lg border p-2 text-sm md:hidden"
        style={{ background: 'var(--bg-panel)' }}
        onClick={() => setOpen((o) => !o)}
        aria-label="Toggle navigation"
      >
        ☰
      </button>
      <main className="min-w-0 flex-1 md:ml-64">
        <div className="mx-auto max-w-3xl px-4 pb-24 pt-4 md:px-8 md:pt-9">{children}</div>
      </main>
    </div>
  )
}

function Sidebar({ dark, toggle, open }: { dark: boolean; toggle: () => void; open: boolean }) {
  const p = useProgress()
  const { path } = useHashRoute()
  const close = useContext(DrawerCtx)
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 overflow-y-auto border-r px-4 py-5 transition-transform md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      style={{ background: 'var(--bg-panel)' }}
    >
      <Link to="/dashboard" className="mb-6 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold" style={{ background: 'var(--accent)', color: '#fff' }}>
          E
        </span>
        <span>
          <span className="block text-sm font-bold">Engineering Academy</span>
          <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
            SDE-2 interview school
          </span>
        </span>
      </Link>

      <Nav to="/dashboard" label="Dashboard" active={path === '/dashboard'} onNav={close} />
      <nav>
        <NavLabel>Tracks</NavLabel>
        {tracks.map((t) => {
          const lessons = t.modules.flatMap((m) => m.lessons)
          const done = lessons.filter((l) => p.completedLessons.includes(l.id)).length
          const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0
          return (
            <Nav
              key={t.id}
              to={`/track/${t.id}`}
              label={t.short}
              active={path === `/track/${t.id}`}
              onNav={close}
              dot={trackColor(t.id)}
              aside={<span className="ml-auto text-[10px]" style={{ color: 'var(--text-3)' }}>{pct}%</span>}
            />
          )
        })}
      </nav>

      <nav>
        <NavLabel>Practice</NavLabel>
        <Nav to="/practice" label="Quizzes" active={path.startsWith('/practice')} onNav={close} />
        <Nav to="/interview" label="Interview Arena" active={path === '/interview'} onNav={close} />
        <Nav to="/revision" label="Revision" active={path === '/revision'} onNav={close} />
        <Nav to="/bookmarks" label="Bookmarks" active={path === '/bookmarks'} onNav={close} />
      </nav>

      <button
        className="mt-8 flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs transition hover:opacity-75"
        onClick={toggle}
      >
        <span>{dark ? '🌙' : '☀️'}</span>
        {dark ? 'Dark' : 'Light'} mode
      </button>
    </aside>
  )
}

function NavLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mt-5 mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
      {children}
    </div>
  )
}

function Nav({ to, label, active, onNav, dot, aside }: { to: string; label: string; active?: boolean; onNav?: () => void; dot?: string; aside?: ReactNode }) {
  return (
    <Link
      to={to}
      onClick={onNav}
      className="mb-0.5 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition"
      style={{
        background: active ? 'var(--accent-soft)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-2)',
        fontWeight: active ? 600 : 450,
      }}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} />}
      <span>{label}</span>
      {aside}
    </Link>
  )
}

export function trackColor(id: string): string {
  return id === 'azure' ? 'var(--cloud)' : id === 'data' ? 'var(--data)' : 'var(--dotnet)'
}

export function ProgressBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-inset)' }}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}
