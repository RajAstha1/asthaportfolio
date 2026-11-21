import type { Object3D } from 'three'
/**
 * Single source of truth for the scroll journey.
 * One ScrollTrigger writes `target`; the render loop smooths it into `progress`
 * and drives the camera and DOM layers from it. No other scroll listeners exist.
 */
export const journey = {
  target: 0, // raw scroll progress 0..1 across the journey section
  progress: 0, // damped progress
  u: 0, // camera path parameter 0..1
  pointer: { x: 0, y: 0 },
  overlay: null as HTMLElement | null,
  hero: null as HTMLElement | null,
  /** The 3D display surface of the laptop; the DOM overlay is projected onto it. */
  screen: null as Object3D | null,
}

/** Fraction of the journey spent holding on the full workspace before moving. */
export const HOLD_START = 0.03
/** Fraction at which the camera reaches the screen (u = 1). The rest is a dwell on the digital workspace. */
export const CAMERA_END = 0.88

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const SCREEN_W = 1280
export const SCREEN_H = 800
