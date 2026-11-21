import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { journey, smoothstep } from '../../journey/store'
import { lighting } from '../lightingState'
import { BirdDragController } from './BirdDragController'
import { BirdFlightController } from './BirdFlightController'
import { disposeBirdGeometry } from './Bird'
import { birdsUI } from './birdsUI'
import { birdSound } from './birdSound'

/** Exactly three birds: the controller builds one bird per palette index (0 sparrow, 1 dove, 2 finch). */
const COUNT = 3
const clamp = THREE.MathUtils.clamp
/** Birds are simulated and drawn while the camera still has the window in view. */
const VISIBLE_UNTIL = 0.8
/** ...and can be picked up while the opening shot is still the main view. */
const GRABBABLE_UNTIL = 0.55

/**
 * BirdFlock: a few small birds living in the garden outside the window.
 *
 * They are ordinary 3D objects in the same scene, placed behind the glass and the wall, so the real window
 * frame and wall occlude them and perspective, depth and the scroll-driven camera apply to them for free.
 * The garden photograph stays as the distant backdrop. Simulation state lives in plain classes updated from
 * useFrame; React never re-renders per frame.
 */
export function BirdFlock() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const dom = useThree((s) => s.gl.domElement)
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  const flock = useMemo(() => new BirdFlightController(COUNT), [])
  const group = flock.group
  const state = useRef({ t: 0, hint: 0 })

  useEffect(() => {
    const drag = new BirdDragController(flock, dom, () => camera, () => journey.u < GRABBABLE_UNTIL)
    drag.attach()
    birdsUI.controller = drag
    const onChange = () => {
      flock.reduceMotion = reduce.matches
    }
    onChange()
    reduce.addEventListener('change', onChange)
    const p = new THREE.Vector3()
    birdSound.bind({
      count: flock.agents.length,
      pan: (i) => clamp(p.copy(flock.agents[i].pos).project(camera).x * 0.7, -0.8, 0.8),
      // the garden recedes as the camera leaves the window and is silent once the laptop fills the view
      level: () => 1 - smoothstep(0.45, 0.88, journey.u),
      active: () => journey.u < 0.9,
    })
    return () => {
      birdSound.unbind()
      reduce.removeEventListener('change', onChange)
      drag.detach()
      if (birdsUI.controller === drag) birdsUI.controller = null
    }
  }, [flock, dom, camera, reduce])

  useEffect(
    () => () => {
      flock.dispose()
      disposeBirdGeometry()
    },
    [flock],
  )

  useFrame((_, dtRaw) => {
    const s = state.current
    birdSound.beat()
    const dt = Math.min(dtRaw, 1 / 20) // frame-rate independent, and no jump after a stalled tab
    s.t += dt

    const inView = journey.u < VISIBLE_UNTIL
    group.visible = inView
    if (inView) {
      // the self-lit term follows the garden's brightness in the active lighting theme
      flock.fill = 0.34 * lighting.current.backgroundIntensity
      flock.update(dt)
    }

    // the "Move the birds" hint: fades in once the scene has settled, out on first interaction or when scrolling on
    const el = birdsUI.hint
    if (el) {
      const want = birdsUI.dismissed ? 0 : smoothstep(2, 3.2, s.t) * (1 - smoothstep(0.02, 0.14, journey.progress))
      s.hint += (want - s.hint) * (1 - Math.exp(-dt * 3))
      el.style.setProperty('--bh', s.hint.toFixed(3))
      const away = journey.progress > 0.14 || !inView
      if (el.dataset.away !== String(away)) el.dataset.away = String(away)
    }
    const snd = birdsUI.sound
    if (snd) {
      // available with the opening view, and for as long as sound is on (so it can always be muted)
      const off = !(journey.progress <= 0.14 || (birdSound.enabled && journey.u < 0.9))
      if (snd.dataset.away !== String(off)) snd.dataset.away = String(off)
    }
  })

  return <primitive object={group} />
}
