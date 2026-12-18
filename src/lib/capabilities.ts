import { useEffect, useState } from 'react'

export type ExperienceMode = 'full' | 'lite'

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

const webgl = typeof document !== 'undefined' ? hasWebGL() : false

function compute(): ExperienceMode {
  if (!webgl) return 'lite'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'lite'
  // Allow 3D on mobile devices with capable hardware
  // Only disable on very small screens or low-end devices
  if (window.matchMedia('(max-width: 480px)').matches) {
    // On very small screens (phones in portrait), check hardware
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) return 'lite'
  }
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 2) return 'lite'
  return 'full'
}

/** 'full' = 3D camera journey. 'lite' = static hero, same content, no WebGL. */
export function useExperienceMode(): ExperienceMode {
  const [mode, setMode] = useState<ExperienceMode>(compute)
  const [forcedLite, setForcedLite] = useState(false)

  useEffect(() => {
    const queries = [
      window.matchMedia('(prefers-reduced-motion: reduce)'),
      window.matchMedia('(max-width: 480px)'),
    ]
    const update = () => setMode(compute())
    queries.forEach((q) => q.addEventListener('change', update))
    const onFail = () => setForcedLite(true)
    window.addEventListener('scene-failed', onFail)
    return () => {
      queries.forEach((q) => q.removeEventListener('change', update))
      window.removeEventListener('scene-failed', onFail)
    }
  }, [])

  return forcedLite ? 'lite' : mode
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
