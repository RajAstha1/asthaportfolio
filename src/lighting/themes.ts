import { useSyncExternalStore } from 'react'

/**
 * Centralised lighting themes. Every field maps onto a real light, environment or
 * renderer setting in the scene (see `LightingRig` in Room.tsx); nothing here is a CSS filter.
 */
export type LightingTheme = {
  id: ThemeId
  label: string
  /** two-colour swatch for the selector: [light, shade] */
  swatch: [string, string]
  /** renderer tone-mapping exposure */
  exposure: number
  /** directional "window" light */
  keyColor: string
  keyIntensity: number
  /** shadow edge softness of the key light */
  shadowSoftness: number
  /** hemisphere fill: sky colour doubles as ambient tone, ground colour tints the shadows */
  ambientIntensity: number
  skyColor: string
  shadowTint: string
  /** image-based lighting contribution and the visible garden HDRI */
  environmentIntensity: number
  backgroundIntensity: number
  /** colour and strength of the pane of glass in the window (tints the garden view) */
  backgroundTint: string
  backgroundTintOpacity: number
  /** desk lamp light colour */
  lampColor: string
  /**
   * How strongly the desk lamp reads against this mood, as a multiplier on the visitor's brightness setting
   * (see lighting/lamp.ts). Themes never set the lamp's absolute level, so they cannot fight the slider.
   */
  lampGain: number
  /** candle flames */
  candleColor: string
  candleIntensity: number
  /** brightness multiplier of the laptop display */
  screenGain: number
}

export type ThemeId = 'daylight' | 'moonlight' | 'sage' | 'academia' | 'cloudy'

export const THEMES: readonly LightingTheme[] = [
  {
    id: 'daylight',
    label: 'Soft Daylight',
    swatch: ['#efe3cf', '#a98a66'],
    exposure: 0.76,
    keyColor: '#f3d8b2',
    keyIntensity: 3.0,
    shadowSoftness: 7,
    ambientIntensity: 0.22,
    skyColor: '#e6dccb',
    shadowTint: '#4a3524',
    environmentIntensity: 0.23,
    backgroundIntensity: 0.55,
    backgroundTint: '#ffffff',
    backgroundTintOpacity: 0.06,
    lampColor: '#f5c896',
    lampGain: 0.9,
    candleColor: '#f2b070',
    candleIntensity: 0.17,
    screenGain: 1,
  },
  {
    id: 'moonlight',
    label: 'Moonlight',
    swatch: ['#a9b8d6', '#2a3350'],
    exposure: 0.82,
    keyColor: '#8da4d2',
    keyIntensity: 1.25,
    shadowSoftness: 9,
    ambientIntensity: 0.3,
    skyColor: '#7f93bb',
    shadowTint: '#1b2236',
    environmentIntensity: 0.17,
    backgroundIntensity: 0.3,
    backgroundTint: '#22345c',
    backgroundTintOpacity: 0.3,
    lampColor: '#f2b274',
    lampGain: 1,
    candleColor: '#f0a65e',
    candleIntensity: 0.24,
    screenGain: 0.95,
  },
  {
    id: 'sage',
    label: 'Sage & Mist',
    swatch: ['#c9d3c0', '#6d7d63'],
    exposure: 0.77,
    keyColor: '#d1ddc5',
    keyIntensity: 2.4,
    shadowSoftness: 9,
    ambientIntensity: 0.3,
    skyColor: '#b7c7ae',
    shadowTint: '#363b2b',
    environmentIntensity: 0.26,
    backgroundIntensity: 0.5,
    backgroundTint: '#aebfa6',
    backgroundTintOpacity: 0.17,
    lampColor: '#efcfa4',
    lampGain: 0.85,
    candleColor: '#efc78f',
    candleIntensity: 0.13,
    screenGain: 1,
  },
  {
    id: 'academia',
    label: 'Dark Academia',
    swatch: ['#9a6a3e', '#2b1a0e'],
    exposure: 0.7,
    keyColor: '#e5a55e',
    keyIntensity: 1.8,
    shadowSoftness: 6,
    ambientIntensity: 0.11,
    skyColor: '#c79c72',
    shadowTint: '#2a190c',
    environmentIntensity: 0.13,
    backgroundIntensity: 0.34,
    backgroundTint: '#3a2410',
    backgroundTintOpacity: 0.14,
    lampColor: '#eb984a',
    lampGain: 1.05,
    candleColor: '#ee9a46',
    candleIntensity: 0.26,
    screenGain: 0.9,
  },
  {
    id: 'cloudy',
    label: 'Cloudy Morning',
    swatch: ['#d6dfe8', '#8f9aa5'],
    exposure: 0.79,
    keyColor: '#cfdeee',
    keyIntensity: 1.9,
    shadowSoftness: 13,
    ambientIntensity: 0.42,
    skyColor: '#c6d5e6',
    shadowTint: '#5a5149',
    environmentIntensity: 0.3,
    backgroundIntensity: 0.62,
    backgroundTint: '#c8d4e0',
    backgroundTintOpacity: 0.15,
    lampColor: '#f2cfac',
    lampGain: 0.85,
    candleColor: '#f2bc84',
    candleIntensity: 0.1,
    screenGain: 1,
  },
]

export const DEFAULT_THEME: ThemeId = 'daylight'
const KEY = 'ihw-lighting-theme'

const byId = (id: string | null | undefined) => THEMES.find((t) => t.id === id)

function readSaved(): ThemeId {
  try {
    return byId(window.localStorage.getItem(KEY))?.id ?? DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

const listeners = new Set<() => void>()
let activeId: ThemeId = typeof window === 'undefined' ? DEFAULT_THEME : readSaved()

export const getThemeId = () => activeId
export const getTheme = () => byId(activeId)!

export function setTheme(id: ThemeId) {
  const t = byId(id)
  if (!t || t.id === activeId) return
  activeId = t.id
  try {
    window.localStorage.setItem(KEY, t.id)
  } catch {
    /* storage may be unavailable; the theme still applies for this visit */
  }
  listeners.forEach((l) => l())
}

export function subscribeTheme(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function useThemeId(): ThemeId {
  return useSyncExternalStore(subscribeTheme, getThemeId, () => DEFAULT_THEME)
}
