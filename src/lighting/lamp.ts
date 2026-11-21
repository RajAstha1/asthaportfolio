import { useSyncExternalStore } from 'react'

/**
 * Desk lamp: the visitor's switch and brightness, plus the lamp's light configuration.
 *
 * Final spotlight intensity = lampIntensity(brightness) x theme.lampGain x eased on/off level.
 * Colour comes from the theme (`lampColor`), so themes set the mood and the visitor sets the level;
 * the two never write the same value. The scene reads all of this in one place (Lamp in Props.tsx).
 */
export const LAMP = {
  /** spotlight intensity (three.js candela, decay 2) at the bottom and top of the slider */
  minIntensity: 0.9,
  maxIntensity: 6,
  defaultBrightness: 0.55,
  /** on/off transition */
  fadeSeconds: 0.5,
  /** spotlight cone (radians) and penumbra; the cone stays inside the shade's 55.7 degree opening */
  angle: 0.92,
  penumbra: 0.8,
  distance: 3,
  /**
   * Light bounced off the lit desk pool, as a fraction of the spotlight. A lamp lights the shelf beside it
   * mostly this way: the opaque shade stops the beam itself from reaching the books.
   */
  bounce: 0.46,
} as const

export type LampSettings = { readonly on: boolean; readonly brightness: number }

const KEY = 'ihw-desk-lamp'
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function read(): LampSettings {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<LampSettings> | null
    if (v && typeof v === 'object') {
      return {
        on: typeof v.on === 'boolean' ? v.on : true,
        brightness: Number.isFinite(v.brightness) ? clamp01(v.brightness as number) : LAMP.defaultBrightness,
      }
    }
  } catch {
    /* storage unavailable or malformed: defaults */
  }
  return { on: true, brightness: LAMP.defaultBrightness }
}

let settings: LampSettings = typeof window === 'undefined' ? { on: true, brightness: LAMP.defaultBrightness } : read()
const listeners = new Set<() => void>()

function commit(next: LampSettings) {
  if (next.on === settings.on && next.brightness === settings.brightness) return
  settings = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    /* the setting still applies for this visit */
  }
  listeners.forEach((l) => l())
}

/** Current settings; the scene reads this every frame without subscribing. */
export const getLamp = () => settings

export const setLampOn = (on: boolean) => commit({ ...settings, on })
export const toggleLamp = () => commit({ ...settings, on: !settings.on })
/** Stores the level without switching the lamp on; it is applied the next time the lamp is on. */
export const setLampBrightness = (b: number) => commit({ ...settings, brightness: clamp01(b) })

export function subscribeLamp(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function useLamp(): LampSettings {
  return useSyncExternalStore(subscribeLamp, getLamp, getLamp)
}

/** Perceptual (logarithmic) mapping from the 0..1 slider to spotlight intensity. */
export function lampIntensity(brightness: number) {
  return LAMP.minIntensity * Math.pow(LAMP.maxIntensity / LAMP.minIntensity, clamp01(brightness))
}
