import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

/** Tiny hash router: #/path?params */
export function useHashRoute(): { path: string; params: URLSearchParams; navigate: (to: string) => void } {
  const read = () => {
    const h = window.location.hash.slice(1) || '/'
    const [p, q] = h.split('?')
    return { path: p, params: new URLSearchParams(q ?? '') }
  }
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const fn = () => setRoute(read())
    window.addEventListener('hashchange', fn)
    return () => window.removeEventListener('hashchange', fn)
  }, [])
  return {
    ...route,
    navigate: (to: string) => {
      window.location.hash = to
      window.scrollTo({ top: 0 })
    },
  }
}

export function Link({ to, className, children, onClick, style }: { to: string; className?: string; children: ReactNode; onClick?: () => void; style?: CSSProperties }) {
  return (
    <a
      href={`#${to}`}
      className={className}
      style={style}
      onClick={onClick}
    >
      {children}
    </a>
  )
}
