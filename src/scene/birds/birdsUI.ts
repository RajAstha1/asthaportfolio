import type { BirdDragController } from './BirdDragController'

/** Small bridge between the 3D flock and the DOM hint / keyboard controls (same pattern as `journey`). */

const KEY = 'ihw-birds-hint'
const read = () => {
  try {
    return window.sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()

export const birdsUI = {
  hint: null as HTMLElement | null,
  sound: null as HTMLElement | null,
  controller: null as BirdDragController | null,
  /** set once the visitor has moved a bird; the hint then stays hidden for the session */
  dismissed: read(),
  message: '',
  dismiss() {
    if (birdsUI.dismissed) return
    birdsUI.dismissed = true
    try {
      window.sessionStorage.setItem(KEY, '1')
    } catch {
      /* storage unavailable: the hint simply returns on reload */
    }
  },
  announce(message: string) {
    birdsUI.message = message
    listeners.forEach((f) => f())
  },
  subscribe(f: () => void) {
    listeners.add(f)
    return () => {
      listeners.delete(f)
    }
  },
}
