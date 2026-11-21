import { useEffect, useState } from 'react'
import { site } from '../content/site'
import { getNode } from './fs'
import { topWindow, useDesktop } from './state'
import { ThemeSelector, type DesktopTheme } from './ThemeSelector'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

export function MenuBar({ theme, onTheme, onLeave }: { theme: DesktopTheme; onTheme: (t: DesktopTheme) => void; onLeave?: () => void }) {
  const { state, dispatch } = useDesktop()
  const now = useClock()
  const top = topWindow(state.windows)
  const topNode = top ? getNode(top.nodeId) : undefined
  const open = state.windows.length
  return (
    <header className="menubar">
      <div className="menubar__left">
        <span className="menubar__logo" aria-hidden="true">
          ✦
        </span>
        <strong className="menubar__name">{site.name}</strong>
        <span className="menubar__app" aria-live="polite">
          {topNode ? topNode.name : 'Desktop'}
        </span>
        {onLeave && (
          <button type="button" className="menubar__btn" onClick={onLeave}>
            <span aria-hidden="true">←</span> Back to the desk
          </button>
        )}
      </div>
      <div className="menubar__right">
        {open > 0 && (
          <button type="button" className="menubar__btn" onClick={() => dispatch({ type: 'closeAll' })} title="Close all windows">
            {open} open · Close all
          </button>
        )}
        <ThemeSelector value={theme} onChange={onTheme} />
        <time className="menubar__clock" dateTime={now.toISOString()}>
          {now.toLocaleDateString(undefined, { weekday: 'short' })} {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </time>
      </div>
    </header>
  )
}
