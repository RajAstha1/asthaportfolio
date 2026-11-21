import { Glyph } from './Glyph'
import { getNode, ROOT } from './fs'
import { useDesktop } from './state'

const ITEMS: { nodeId: string; label: string; tone: 'sage' | 'clay' | 'sand' }[] = [
  { nodeId: ROOT, label: 'Files', tone: 'sand' },
  { nodeId: 'work', label: 'My Work', tone: 'sage' },
  { nodeId: 'about', label: 'About Me', tone: 'clay' },
  { nodeId: 'resume', label: 'Resume', tone: 'clay' },
  { nodeId: 'contact', label: "Let's Connect", tone: 'sand' },
]

export function Dock() {
  const { state, dispatch } = useDesktop()
  return (
    <nav className="dock" aria-label="Dock">
      <ul>
        {ITEMS.map((it) => {
          const node = getNode(it.nodeId)!
          const running = state.windows.filter((w) => (node.kind === 'folder' ? w.kind === 'explorer' && w.nodeId === it.nodeId : w.nodeId === it.nodeId))
          const minimized = running.length > 0 && running.every((w) => w.minimized)
          return (
            <li key={it.nodeId}>
              <button type="button" className="dock__item" aria-label={`${it.label}${running.length ? (minimized ? ' (minimised)' : ' (open)') : ''}`} onClick={() => dispatch({ type: 'open', nodeId: it.nodeId })}>
                <span className="dock__tile">
                  <Glyph kind={node.kind === 'folder' ? 'folder' : node.glyph} tone={it.tone} size={34} />
                </span>
                <span className="dock__tip" aria-hidden="true">
                  {it.label}
                </span>
                <span className={`dock__dot${running.length ? ' is-on' : ''}${minimized ? ' is-min' : ''}`} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
