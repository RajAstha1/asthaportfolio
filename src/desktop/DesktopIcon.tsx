import { Glyph } from './Glyph'
import { getNode } from './fs'
import { useActivation } from './hooks'
import { useDesktop } from './state'

/** A note pinned to the desktop board: paper tile, glyph (or project thumbnail) and a file name. */
export function DesktopIcon({ nodeId, tone = 'sage', tilt = 0 }: { nodeId: string; tone?: 'sage' | 'clay' | 'sand'; tilt?: number }) {
  const node = getNode(nodeId)!
  const { state } = useDesktop()
  const act = useActivation(nodeId)
  const selected = state.selected === nodeId
  return (
    <button type="button" className={`dicon${selected ? ' is-selected' : ''}`} style={{ ['--tilt' as string]: `${tilt}deg` }} aria-label={`${node.name}, ${node.type}`} aria-pressed={selected} {...act}>
      <span className="dicon__paper" aria-hidden="true">
        {node.thumb ? <img src={node.thumb} alt="" width={64} height={40} draggable={false} /> : <Glyph kind={node.glyph} tone={tone} size={46} />}
      </span>
      <span className="dicon__label">{node.name}</span>
    </button>
  )
}
