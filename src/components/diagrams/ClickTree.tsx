import { useState } from 'react'

/**
 * ClickTree — an explorable hierarchy (used for the Azure resource hierarchy and
 * anything shaped like a containment tree). Clicking a node selects it and shows
 * its annotation + children.
 */
export interface TreeNode {
  name: string
  note: string
  children?: TreeNode[]
}

export function ClickTree({ root }: { root: TreeNode }) {
  const [path, setPath] = useState<number[]>([])
  const node = select(root, path)
  return (
    <div className="my-5 grid gap-4 rounded-xl border p-4 md:grid-cols-2" style={{ background: 'var(--bg-panel)' }}>
      <div>
        <Node root={root} path={[]} selected={path} onSelect={setPath} depth={0} />
      </div>
      <div className="anim-fade-up rounded-lg p-3 text-sm" style={{ background: 'var(--bg-inset)' }} key={path.join('.')}>
        <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
          {node.name}
        </div>
        <div className="mt-1.5 leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {node.note}
        </div>
        {node.children && (
          <div className="mt-2 text-xs" style={{ color: 'var(--text-3)' }}>
            Contains {node.children.length} level{node.children.length > 1 ? 's' : ''} below.
          </div>
        )}
      </div>
    </div>
  )
}

function select(n: TreeNode, path: number[]): TreeNode {
  let cur = n
  for (const i of path) {
    if (!cur.children?.[i]) return cur
    cur = cur.children[i]
  }
  return cur
}

function Node({ root, path, selected, onSelect, depth }: { root: TreeNode; path: number[]; selected: number[]; onSelect: (p: number[]) => void; depth: number }) {
  const isSelected = selected.join('.') === path.join('.')
  const activeChain = isChain(path, selected)
  const expanded = activeChain || depth === 0
  return (
    <div style={{ marginLeft: depth * 14 }}>
      <button
        className="my-0.5 w-full rounded-lg border px-2.5 py-1.5 text-left text-xs transition"
        style={{
          background: isSelected ? 'var(--accent-soft)' : 'var(--bg-panel)',
          borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
          color: isSelected ? 'var(--accent)' : 'var(--text-2)',
          fontWeight: isSelected ? 650 : 500,
          cursor: 'pointer',
        }}
        onClick={() => onSelect(path)}
      >
        {isSelected ? '▾ ' : expanded && root.children ? '▸ ' : ''}
        {root.name}
      </button>
      {expanded &&
        root.children?.map((c, k) => (
          <Node key={k} root={c} path={[...path, k]} selected={selected} onSelect={onSelect} depth={depth + 1} />
        ))}
    </div>
  )
}

/** true when `path` is a prefix of `selected` (i.e. we're on the selected chain) */
function isChain(path: number[], selected: number[]): boolean {
  return path.length < selected.length && selected.slice(0, path.length).join('.') === path.join('.')
}
