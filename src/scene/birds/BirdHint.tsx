import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent } from 'react'
import { birdsUI } from './birdsUI'
import { birdSound, useBirdSound } from './birdSound'

const STEP = 0.07

/**
 * "Move the birds": a quiet hint for pointer users and the keyboard route into the same interaction.
 * Enter or Space picks a bird (again for the next one), arrow keys move it, plus/minus change its distance,
 * Escape or leaving the control lets it go. It fades after the first interaction but stays reachable by Tab,
 * where it becomes visible again on focus.
 */
export function BirdHint() {
  const ref = useRef<HTMLDivElement>(null)
  const message = useSyncExternalStore(birdsUI.subscribe, () => birdsUI.message)

  useEffect(() => {
    birdsUI.hint = ref.current
    return () => {
      birdsUI.hint = null
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const c = birdsUI.controller
    if (!c || c.keyboardIndex < 0) return // nothing picked yet: keys behave normally (arrows scroll)
    const k = e.key
    const s = e.shiftKey ? STEP * 2.5 : STEP
    let handled = true
    if (k === 'ArrowLeft') c.nudge(-s, 0, 0)
    else if (k === 'ArrowRight') c.nudge(s, 0, 0)
    else if (k === 'ArrowUp') c.nudge(0, s, 0)
    else if (k === 'ArrowDown') c.nudge(0, -s, 0)
    else if (k === '+' || k === '=' || k === 'PageUp') c.nudge(0, 0, s)
    else if (k === '-' || k === '_' || k === 'PageDown') c.nudge(0, 0, -s)
    else if (k === 'Escape') c.releaseKeyboard(true)
    else handled = false
    if (handled) e.preventDefault()
  }

  return (
    <>
    <div className="bird-hint" ref={ref} data-away="true">
      <button
        type="button"
        className="bird-hint__btn"
        aria-describedby="bird-hint-help"
        onClick={() => birdsUI.controller?.selectNext()}
        onKeyDown={onKeyDown}
        onBlur={() => birdsUI.controller?.releaseKeyboard()}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M2 11c3-4 6-4 8.5-.5C12 8 14.5 7 18 8l3-2-1 4c-.5 5-4 8-9 8-3 0-5.500-1.500-7-4l-2-3z" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinejoin="round" />
        </svg>
        <span>Move the birds</span>
      </button>
      <span id="bird-hint-help" className="sr-only">
        Press Enter to pick up a bird, and again for the next one. Arrow keys move it, plus and minus change its distance, Escape lets it go.
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {message}
      </span>
    </div>
    <SoundToggle />
    </>
  )
}

/** Garden sound switch. Starts off; the first press is the user gesture browsers require before audio may play. */
function SoundToggle() {
  const { enabled } = useBirdSound()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    birdsUI.sound = ref.current
    return () => {
      birdsUI.sound = null
    }
  }, [])
  return (
    <div className="bird-sound" ref={ref} data-away="true">
      <button
        type="button"
        className="bird-sound__btn"
        aria-pressed={enabled}
        aria-label="Garden bird sounds"
        title={enabled ? 'Mute garden sounds' : 'Play garden sounds'}
        onClick={() => birdSound.toggle()}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" />
          {enabled ? (
            <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
          ) : (
            <path d="M16 9.500l5 5M21 9.500l-5 5" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
          )}
        </svg>
      </button>
    </div>
  )
}
