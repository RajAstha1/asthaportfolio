import { useSyncExternalStore } from 'react'

/**
 * Garden birdsong, synthesised with the Web Audio API.
 *
 * There is no licensed bird recording in the repository, so this is a synthesis, not a field recording: short
 * sine-based notes with pitch glides, a faint second harmonic and (for the whistler) vibrato, shaped into three
 * different "voices", one per bird. It is deliberately sparse and quiet. It is silent until the visitor switches
 * it on (browsers only allow audio after a gesture), pauses whenever the scene is not drawing, and releases all
 * of its audio nodes when the scene unmounts.
 */

export type Voice = 0 | 1 | 2 // 0 chipping sparrow, 1 trilling finch, 2 whistling robin-like singer

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
type Rand = () => number
const between = (r: Rand, a: number, b: number) => a + (b - a) * r()

type NoteOpts = {
  dur: number
  f0: number
  f1: number
  amp: number
  /** vibrato [Hz, depth in Hz] */
  vib?: [number, number]
}

/** One note: a gliding sine with a fast attack and an exponential decay. */
function note(ctx: BaseAudioContext, out: AudioNode, t: number, o: NoteOpts) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.amp, t + Math.min(0.01, o.dur * 0.25))
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur)
  g.connect(out)
  const stop = t + o.dur + 0.03
  const partials: [number, number][] = [
    [1, 1],
    [2, 0.16], // a little brightness
  ]
  for (const [mult, level] of partials) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(o.f0 * mult, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, o.f1 * mult), t + o.dur * 0.92)
    const pg = ctx.createGain()
    pg.gain.value = level
    osc.connect(pg).connect(g)
    if (o.vib) {
      const lfo = ctx.createOscillator()
      lfo.frequency.value = o.vib[0]
      const depth = ctx.createGain()
      depth.gain.value = o.vib[1] * mult
      lfo.connect(depth).connect(osc.frequency)
      lfo.start(t)
      lfo.stop(stop)
    }
    osc.start(t)
    osc.stop(stop)
  }
}

/**
 * Schedule one phrase at time `t` for a voice, panned to `pan` (-1..1). Returns the time it ends.
 * Pitch, spacing and note count are randomised every time so no two phrases repeat exactly.
 */
export function renderPhrase(ctx: BaseAudioContext, dest: AudioNode, t: number, voice: Voice, pan: number, rand: Rand, gain = 1): number {
  const panner = ctx.createStereoPanner()
  panner.pan.value = clamp(pan, -1, 1)
  const bus = ctx.createGain()
  bus.gain.value = gain
  bus.connect(panner).connect(dest)
  const shift = between(rand, 0.94, 1.07) // each phrase is a little higher or lower
  let at = t
  if (voice === 0) {
    // sparrow: a handful of short, flat "chip" notes at uneven intervals
    const n = 3 + Math.floor(rand() * 4)
    for (let i = 0; i < n; i++) {
      const f = between(rand, 3000, 3700) * shift
      const dur = between(rand, 0.045, 0.085)
      note(ctx, bus, at, { dur, f0: f, f1: f * between(rand, 0.9, 1.1), amp: 0.5 * (1 - i * 0.07) })
      at += dur + between(rand, 0.07, 0.2)
    }
  } else if (voice === 1) {
    // finch: a quick descending trill that ends on a longer falling note
    const n = 6 + Math.floor(rand() * 5)
    let f = between(rand, 4200, 4900) * shift
    for (let i = 0; i < n; i++) {
      const dur = between(rand, 0.03, 0.045)
      note(ctx, bus, at, { dur, f0: f, f1: f * 0.9, amp: 0.34 })
      f *= between(rand, 0.965, 0.99)
      at += dur + between(rand, 0.02, 0.04)
    }
    const dur = between(rand, 0.11, 0.16)
    note(ctx, bus, at, { dur, f0: f * 1.02, f1: f * 0.68, amp: 0.4 })
    at += dur
  } else {
    // robin-like singer: slow, clear whistles that rise or fall, with a light vibrato
    const n = 3 + Math.floor(rand() * 3)
    let f = between(rand, 2500, 3300) * shift
    for (let i = 0; i < n; i++) {
      const dur = between(rand, 0.13, 0.24)
      const up = rand() < 0.5
      const f1 = f * (up ? between(rand, 1.15, 1.45) : between(rand, 0.68, 0.88))
      note(ctx, bus, at, { dur, f0: f, f1, amp: 0.42, vib: [between(rand, 5, 8), between(rand, 18, 45)] })
      f = clamp(f1 * between(rand, 0.9, 1.1), 2100, 4200)
      at += dur + between(rand, 0.08, 0.26)
    }
  }
  // the bus and panner are collected once the last note stops
  return at
}

export type SoundEnv = {
  count: number
  /** stereo position of bird i from where it is on screen, -1..1 */
  pan: (i: number) => number
  /** 0..1: how much of the garden is in view (the sound recedes as the camera leaves the window) */
  level: () => number
  /** true while the scene is actually drawing */
  active: () => boolean
}

const VOLUME = 0.32 // master gain ceiling; phrases peak well under this
const TICK_MS = 250

class Engine {
  enabled = false
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private env: SoundEnv | null = null
  private timer = 0
  private next: number[] = []
  private lastStart = 0
  private lastBeat = 0
  private readonly listeners = new Set<() => void>()
  private readonly onVisibility = () => this.tick()

  subscribe = (cb: () => void) => {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }
  private emit() {
    this.listeners.forEach((l) => l())
  }

  /** Called by the scene every frame it draws; a stale heartbeat means the scene is paused. */
  beat() {
    this.lastBeat = performance.now()
  }

  bind(env: SoundEnv) {
    this.env = env
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  /** The scene is going away: stop everything and release the audio context. */
  unbind() {
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.clearInterval(this.timer)
    this.timer = 0
    const ctx = this.ctx
    this.ctx = null
    this.master = null
    this.env = null
    this.next = []
    if (ctx) void ctx.close().catch(() => undefined)
    if (this.enabled) {
      this.enabled = false
      this.emit()
    }
  }

  /** Must be called from a user gesture (a click on the sound control). */
  async enable() {
    if (this.enabled || !this.env) return
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    if (!this.ctx) {
      const ctx = new AC()
      const master = ctx.createGain()
      master.gain.value = 0
      // outdoors: roll off the top and the rumble so it sits beyond the glass
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 5600
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 1400
      master.connect(lp).connect(hp).connect(ctx.destination)
      this.ctx = ctx
      this.master = master
    }
    try {
      await this.ctx.resume()
    } catch {
      return // the browser refused; stay muted
    }
    if (!this.ctx || !this.env) return
    this.enabled = true
    const now = this.ctx.currentTime
    // first phrases: soon, but staggered
    this.next = Array.from({ length: this.env.count }, (_, i) => now + 1.2 + i * 2.1 + Math.random() * 3)
    this.lastStart = now
    this.timer = window.setInterval(() => this.tick(), TICK_MS)
    this.emit()
    this.tick()
  }

  disable() {
    if (!this.enabled) return
    this.enabled = false
    window.clearInterval(this.timer)
    this.timer = 0
    const ctx = this.ctx
    if (ctx && this.master) {
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
      window.setTimeout(() => {
        if (!this.enabled && this.ctx === ctx && ctx.state === 'running') void ctx.suspend().catch(() => undefined)
      }, 500)
    }
    this.emit()
  }

  toggle() {
    if (this.enabled) this.disable()
    else void this.enable()
  }

  private tick() {
    const { ctx, master, env } = this
    if (!this.enabled || !ctx || !master || !env) return
    const live = !document.hidden && performance.now() - this.lastBeat < 1500 && env.active()
    if (!live) {
      // scene paused, tab hidden or scrolled away: stop making sound and let the device sleep
      if (ctx.state === 'running') void ctx.suspend().catch(() => undefined)
      return
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined)
      return
    }
    const now = ctx.currentTime
    master.gain.setTargetAtTime(VOLUME * clamp(env.level(), 0, 1), now, 0.3)
    for (let i = 0; i < env.count; i++) {
      // never talk over another bird: phrases start at least ~1.4 s apart
      if (now < this.next[i] || now - this.lastStart < 1.4) continue
      const start = now + 0.05
      const end = renderPhrase(ctx, master, start, (i % 3) as Voice, env.pan(i), Math.random, between(Math.random, 0.7, 1))
      this.lastStart = start
      // then a long, irregular silence for this bird; sometimes a much longer one
      this.next[i] = end + between(Math.random, 3, 10) + (Math.random() < 0.25 ? between(Math.random, 4, 9) : 0)
    }
  }
}

export const birdSound = new Engine()

export function useBirdSound(): { enabled: boolean } {
  const enabled = useSyncExternalStore(birdSound.subscribe, () => birdSound.enabled, () => false)
  return { enabled }
}
