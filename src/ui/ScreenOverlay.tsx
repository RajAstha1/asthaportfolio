import { useEffect, useRef } from 'react'
import { DesktopShell } from '../desktop/DesktopShell'
import { journey } from '../journey/store'

/**
 * The laptop's operating system. A fixed 1280x800 surface that the camera rig positions and scales over the
 * projected 3D display, then grows to fill the viewport. It is interactive only once it fills the viewport.
 */
export function ScreenOverlay() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    journey.overlay = ref.current
    return () => {
      journey.overlay = null
    }
  }, [])

  return (
    <div className="screen" ref={ref} style={{ visibility: 'hidden', opacity: 0 }} inert>
      <DesktopShell embedded />
    </div>
  )
}
