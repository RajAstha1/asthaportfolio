import { useMemo, useState } from 'react'
import { Glyph } from './Glyph'
import { getNode, isFolder, pathTo, ROOT, type FsNode } from './fs'
import { useMedia } from './hooks'
import { useDesktop, type Win } from './state'
import { projects } from '../content/projects'
import { site } from '../content/site'

const PLACES = [ROOT, 'work', 'skills-exp', 'journal']

export function FileExplorer({ win }: { win: Win }) {
  const { dispatch, compact } = useDesktop()
  const coarse = useMedia('(pointer: coarse)')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const folder = getNode(win.nodeId)!
  const crumbs = pathTo(win.nodeId)

  const items = useMemo(() => {
    const all = (folder.children ?? []).map((id) => getNode(id)!).filter(Boolean)
    const q = query.trim().toLowerCase()
    return q ? all.filter((n) => `${n.name} ${n.meta ?? ''} ${n.type}`.toLowerCase().includes(q)) : all
  }, [folder, query])

  const go = (id: string) => {
    setSel(null)
    setQuery('')
    dispatch({ type: 'navigate', id: win.id, nodeId: id })
  }
  const openItem = (n: FsNode) => (isFolder(n) ? go(n.id) : dispatch({ type: 'open', nodeId: n.id }))
  const single = compact || coarse
  const sample = folder.id === 'work' && projects.some((p) => p.placeholder)
  const sampleJournal = folder.id === 'journal' && site.placeholderContent

  return (
    <div className="fx">
      <aside className="fx__side" aria-label="Places">
        <p className="fx__sidehead">Places</p>
        <ul>
          {PLACES.map((id) => {
            const n = getNode(id)!
            return (
              <li key={id}>
                <button type="button" className="fx__place" aria-current={win.nodeId === id ? 'page' : undefined} onClick={() => go(id)}>
                  <Glyph kind="folder" tone={id === 'work' ? 'sage' : id === ROOT ? 'sand' : 'clay'} size={20} />
                  {n.name}
                </button>
              </li>
            )
          })}
        </ul>
      </aside>
      <div className="fx__main">
        <div className="fx__bar">
          <button type="button" className="fx__nav" aria-label="Back" disabled={win.history.length === 0} onClick={() => dispatch({ type: 'back', id: win.id })}>
            ‹
          </button>
          <nav aria-label="Current folder" className="fx__crumbs">
            <ol>
              {crumbs.map((c, i) => (
                <li key={c.id}>
                  {i === crumbs.length - 1 ? (
                    <span aria-current="page">{c.name}</span>
                  ) : (
                    <button type="button" onClick={() => go(c.id)}>
                      {c.name}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <input type="search" className="fx__search" placeholder="Search" aria-label={`Search in ${folder.name}`} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && query && (e.stopPropagation(), setQuery(''))} />
          <div className="fx__views" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'grid'} aria-label="Grid view" title="Grid view" onClick={() => setView('grid')}>
              ▦
            </button>
            <button type="button" aria-pressed={view === 'list'} aria-label="List view" title="List view" onClick={() => setView('list')}>
              ☰
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <p className="fx__empty">{query ? `Nothing matches “${query}”.` : 'This folder is empty.'}</p>
        ) : (
          <ul className={`fx__items fx__items--${view}`}>
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`fx__item${sel === n.id ? ' is-selected' : ''}`}
                  aria-label={`${n.name}, ${n.type}${n.meta ? `, ${n.meta}` : ''}`}
                  onClick={() => (single ? openItem(n) : setSel(n.id))}
                  onDoubleClick={() => openItem(n)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      openItem(n)
                    }
                  }}
                >
                  <span className="fx__thumb" aria-hidden="true">
                    {n.thumb ? <img src={n.thumb} alt="" loading="lazy" draggable={false} /> : <Glyph kind={n.glyph} tone={n.kind === 'folder' ? 'sage' : 'clay'} size={view === 'grid' ? 52 : 24} />}
                  </span>
                  <span className="fx__name">{n.name}</span>
                  <span className="fx__meta">{n.meta ?? ''}</span>
                  <span className="fx__type">{n.type}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <footer className="fx__status">
          <span>
            {items.length} item{items.length === 1 ? '' : 's'}
          </span>
          {(sample || sampleJournal) && <span className="fx__sample">Sample content · edit src/content</span>}
          {!single && items.length > 0 && <span className="fx__hint">Double-click to open</span>}
        </footer>
      </div>
    </div>
  )
}
