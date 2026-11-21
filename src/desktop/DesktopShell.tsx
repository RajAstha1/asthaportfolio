import { useEffect, useId, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { projects } from '../content/projects'
import { site } from '../content/site'
import { jumpToDesktop, leaveDesktop } from '../ui/scrollActions'
import './desktop.css'
import { DesktopIcon } from './DesktopIcon'
import { Dock } from './Dock'
import { getNode, HASH_TO_NODE } from './fs'
import { useActivation } from './hooks'
import { MenuBar } from './MenuBar'
import { DesktopProvider, useDesktop } from './state'
import { useDesktopTheme } from './ThemeSelector'
import { WindowLayer } from './WindowLayer'

function Polaroid({ projectId, tilt }: { projectId: string; tilt: number }) {
  const nodeId = `project:${projectId}`
  const node = getNode(nodeId)!
  const act = useActivation(nodeId)
  return (
    <button type="button" className="polaroid" style={{ ['--tilt' as string]: `${tilt}deg` }} aria-label={`${node.name}, project`} {...act}>
      <img src={node.thumb} alt="" loading="lazy" draggable={false} width={160} height={100} />
      <span>{node.name}</span>
    </button>
  )
}

function Shell({ embedded }: { embedded: boolean }) {
  const { state, dispatch, compact } = useDesktop()
  const [theme, setTheme] = useDesktopTheme()
  const root = useRef<HTMLDivElement>(null)
  const ids = { folders: useId(), important: useId(), notes: useId(), pinned: useId() }
  const { hash } = useLocation()

  // Keep the reducer informed of the desktop's real size (it is resized while it grows from the laptop screen).
  useEffect(() => {
    const el = root.current
    if (!el) return
    let t = 0
    const push = () => dispatch({ type: 'bounds', w: el.offsetWidth, h: el.offsetHeight })
    push()
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t)
      t = window.setTimeout(push, 90)
    })
    ro.observe(el)
    return () => {
      window.clearTimeout(t)
      ro.disconnect()
    }
  }, [dispatch])

  // Old deep links (/#work, /#contact ...) open the matching window.
  useEffect(() => {
    const nodeId = HASH_TO_NODE[hash.slice(1)]
    if (!nodeId) return
    const id = window.setTimeout(() => {
      if (embedded) jumpToDesktop()
      dispatch({ type: 'open', nodeId })
    }, 80)
    return () => window.clearTimeout(id)
  }, [hash, embedded, dispatch])

  return (
    <div ref={root} className="dsk" data-dtheme={theme} data-compact={compact || undefined}>
      <MenuBar theme={theme} onTheme={setTheme} onLeave={embedded ? leaveDesktop : undefined} />
      {!embedded && <h1 className="sr-only">{site.name}</h1>}
      <div className="dsk__surface" onPointerDown={(e) => !(e.target as HTMLElement).closest('button') && dispatch({ type: 'select', nodeId: null })}>
        <section className="board board--folders" aria-labelledby={ids.folders}>
          <h2 id={ids.folders} className="board__title">
            My Folders
          </h2>
          <ul className="board__icons">
            <li>
              <DesktopIcon nodeId="work" tone="sage" tilt={-1.2} />
            </li>
            <li>
              <DesktopIcon nodeId="skills-exp" tone="clay" tilt={0.8} />
            </li>
            <li>
              <DesktopIcon nodeId="journal" tone="sand" tilt={-0.6} />
            </li>
          </ul>
        </section>
        <section className="board board--notes" aria-labelledby={ids.notes}>
          <h2 id={ids.notes} className="board__title">
            Notes
          </h2>
          <p className="note">{site.desktop.note}</p>
        </section>
        <section className="board board--important" aria-labelledby={ids.important}>
          <h2 id={ids.important} className="board__title">
            Important
          </h2>
          <ul className="board__icons">
            <li>
              <DesktopIcon nodeId="about" tone="clay" tilt={0.9} />
            </li>
            <li>
              <DesktopIcon nodeId="resume" tone="clay" tilt={-0.7} />
            </li>
            <li>
              <DesktopIcon nodeId="contact" tone="sand" tilt={1.1} />
            </li>
          </ul>
        </section>
        {projects.length > 0 && (
          <section className="board board--pinned" aria-labelledby={ids.pinned}>
            <h2 id={ids.pinned} className="board__title">
              Pinned work
            </h2>
            <ul className="polaroids">
              {projects.slice(0, 6).map((p, i) => (
                <li key={p.id}>
                  <Polaroid projectId={p.id} tilt={[-1.5, 1, -0.6, 1.4, -1, 0.7][i % 6]} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <WindowLayer />
      <Dock />
      <p className="sr-only" aria-live="polite">
        {state.windows.length} windows open
      </p>
    </div>
  )
}

/** The whole desktop. `embedded` = shown on the 3D laptop (adds the way back to the desk). */
export function DesktopShell({ embedded = false }: { embedded?: boolean }) {
  return (
    <DesktopProvider>
      <Shell embedded={embedded} />
    </DesktopProvider>
  )
}
