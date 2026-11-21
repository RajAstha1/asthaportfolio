import { useEffect, useState, type KeyboardEvent } from 'react'
import { useDesktop } from './state'

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const f = () => setOn(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [query])
  return on
}

/**
 * Click/keyboard behaviour shared by every openable thing. With a mouse: click selects, double-click opens.
 * On touch, in the compact layout, and from the keyboard (Enter), a single activation opens.
 */
export function useActivation(nodeId: string) {
  const { dispatch, compact } = useDesktop()
  const coarse = useMedia('(pointer: coarse)')
  const single = compact || coarse
  return {
    onClick: () => dispatch(single ? { type: 'open', nodeId } : { type: 'select', nodeId }),
    onDoubleClick: () => dispatch({ type: 'open', nodeId }),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        dispatch({ type: 'open', nodeId })
      }
    },
  }
}
