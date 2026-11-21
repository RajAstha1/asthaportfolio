import * as THREE from 'three'
import { getTheme, type LightingTheme } from '../lighting/themes'

/** Live, damped values the scene reads every frame. Colours are THREE.Colors. */
export type LightingState = {
  exposure: number
  keyColor: THREE.Color
  keyIntensity: number
  shadowSoftness: number
  ambientIntensity: number
  skyColor: THREE.Color
  shadowTint: THREE.Color
  environmentIntensity: number
  backgroundIntensity: number
  backgroundTint: THREE.Color
  backgroundTintOpacity: number
  lampColor: THREE.Color
  lampGain: number
  candleColor: THREE.Color
  candleIntensity: number
  screenGain: number
}

function stateFrom(t: LightingTheme): LightingState {
  return {
    exposure: t.exposure,
    keyColor: new THREE.Color(t.keyColor),
    keyIntensity: t.keyIntensity,
    shadowSoftness: t.shadowSoftness,
    ambientIntensity: t.ambientIntensity,
    skyColor: new THREE.Color(t.skyColor),
    shadowTint: new THREE.Color(t.shadowTint),
    environmentIntensity: t.environmentIntensity,
    backgroundIntensity: t.backgroundIntensity,
    backgroundTint: new THREE.Color(t.backgroundTint),
    backgroundTintOpacity: t.backgroundTintOpacity,
    lampColor: new THREE.Color(t.lampColor),
    lampGain: t.lampGain,
    candleColor: new THREE.Color(t.candleColor),
    candleIntensity: t.candleIntensity,
    screenGain: t.screenGain,
  }
}

/** `current` is what is rendered; it eases toward the selected theme. One shared instance, no scene remount on change. */
export const lighting = { current: stateFrom(getTheme()) }

let lastId = getTheme().id
let target = stateFrom(getTheme())

/** Exponential approach: frame-rate independent, about a second to settle. */
export function stepLighting(dt: number, reduceMotion: boolean) {
  const t = getTheme()
  if (t.id !== lastId) {
    lastId = t.id
    target = stateFrom(t)
  }
  const k = reduceMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 3.6)
  const c = lighting.current
  const g = target
  const n = (a: number, b: number) => a + (b - a) * k
  c.exposure = n(c.exposure, g.exposure)
  c.keyColor.lerp(g.keyColor, k)
  c.keyIntensity = n(c.keyIntensity, g.keyIntensity)
  c.shadowSoftness = n(c.shadowSoftness, g.shadowSoftness)
  c.ambientIntensity = n(c.ambientIntensity, g.ambientIntensity)
  c.skyColor.lerp(g.skyColor, k)
  c.shadowTint.lerp(g.shadowTint, k)
  c.environmentIntensity = n(c.environmentIntensity, g.environmentIntensity)
  c.backgroundIntensity = n(c.backgroundIntensity, g.backgroundIntensity)
  c.backgroundTint.lerp(g.backgroundTint, k)
  c.backgroundTintOpacity = n(c.backgroundTintOpacity, g.backgroundTintOpacity)
  c.lampColor.lerp(g.lampColor, k)
  c.lampGain = n(c.lampGain, g.lampGain)
  c.candleColor.lerp(g.candleColor, k)
  c.candleIntensity = n(c.candleIntensity, g.candleIntensity)
  c.screenGain = n(c.screenGain, g.screenGain)
}
