import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { CAMERA_END, HOLD_START, SCREEN_H, SCREEN_W, clamp01, journey, smoothstep } from '../journey/store'
import { homography, toMatrix3d } from './homography'
import { LAPTOP, LAPTOP_DIM, laptopScreenLocal } from './layout'

export const FOV = 38

/** Authored waypoints: world-space camera position and look-at target. */
const WAYPOINTS: { pos: [number, number, number]; look: [number, number, number] }[] = [
  { pos: [0.1, 0.5, 1.55], look: [0.05, 0.33, -0.3] }, // A  the whole workspace
  { pos: [0.16, 0.4, 1.05], look: [0.2, 0.18, -0.1] }, // B  move toward the desk
  { pos: [0.02, 0.2, 0.7], look: [0.3, 0.07, 0.1] }, // C  notebook and mug fill the foreground
  { pos: [0.26, 0.17, 0.52], look: [0.42, 0.2, -0.2] }, // D  slip past the mug, laptop behind
]

/** Laptop display centre, outward normal and world-space size, from the laptop's own layout constants. */
export function laptopScreenFrame() {
  const l = laptopScreenLocal()
  const m = new THREE.Matrix4().makeRotationY(LAPTOP.yaw)
  const centre = new THREE.Vector3(0, l.y * LAPTOP.scale, l.z * LAPTOP.scale).applyMatrix4(m).add(new THREE.Vector3(LAPTOP.x, 0, LAPTOP.z))
  const normal = new THREE.Vector3(0, l.ny, l.nz).applyMatrix4(m).normalize()
  return { centre, normal, w: LAPTOP_DIM.screenW * LAPTOP.scale, h: LAPTOP_DIM.screenH * LAPTOP.scale }
}

function buildPath(aspect: number) {
  const { centre, normal, w, h } = laptopScreenFrame()
  const t = Math.tan((FOV * Math.PI) / 360)
  // distance at which the whole display fills ~90% of the viewport, whichever dimension is limiting
  const fit = Math.max(h / 0.9 / (2 * t), w / 0.9 / (2 * t * aspect))
  const E = {
    pos: centre.clone().addScaledVector(normal, 0.7).add(new THREE.Vector3(0, 0.0, 0)),
    look: centre.clone().add(new THREE.Vector3(0, -0.01, 0)),
  }
  const F = { pos: centre.clone().addScaledVector(normal, fit), look: centre.clone() }
  const v = (a: readonly [number, number, number]) => new THREE.Vector3(...a)
  const pts = [...WAYPOINTS.map((w) => ({ pos: v(w.pos), look: v(w.look) })), E, F]
  return {
    pos: new THREE.CatmullRomCurve3(pts.map((p) => p.pos), false, 'centripetal'),
    look: new THREE.CatmullRomCurve3(pts.map((p) => p.look), false, 'centripetal'),
  }
}

const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const local = [
  new THREE.Vector3(-LAPTOP_DIM.screenW / 2, LAPTOP_DIM.screenH / 2, 0),
  new THREE.Vector3(LAPTOP_DIM.screenW / 2, LAPTOP_DIM.screenH / 2, 0),
  new THREE.Vector3(LAPTOP_DIM.screenW / 2, -LAPTOP_DIM.screenH / 2, 0),
  new THREE.Vector3(-LAPTOP_DIM.screenW / 2, -LAPTOP_DIM.screenH / 2, 0),
]

/**
 * Scroll-driven camera rig. The camera has a real world-space position and orientation, both read from
 * authored curves; the portfolio overlay is positioned by projecting the 3D display's four corners.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const aspect = size.width / size.height
  const path = useMemo(() => buildPath(aspect), [aspect])
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), first: true, pointer: new THREE.Vector2() }), [])

  useFrame((_, dt) => {
    if (tmp.first) {
      journey.progress = journey.target
      tmp.first = false
    }
    journey.progress += (journey.target - journey.progress) * (1 - Math.exp(-6 * Math.min(dt, 0.05)))
    const p = journey.progress
    const raw = clamp01((p - HOLD_START) / (CAMERA_END - HOLD_START))
    const u = raw * 0.5 + smoothstep(0, 1, raw) * 0.5
    journey.u = u

    path.pos.getPoint(u, tmp.pos)
    path.look.getPoint(u, tmp.look)
    // a hint of pointer parallax in the opening wide shot only
    const k = 1 - smoothstep(0, 0.25, u)
    tmp.pos.x += journey.pointer.x * 0.03 * k
    tmp.pos.y += journey.pointer.y * 0.015 * k

    const dbg = debugCamera()
    if (dbg) {
      camera.position.set(dbg[0], dbg[1], dbg[2])
      camera.lookAt(dbg[3], dbg[4], dbg[5])
    } else {
      camera.position.copy(tmp.pos)
      camera.lookAt(tmp.look)
    }
    camera.fov = FOV
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()

    updateDom(camera, size.width, size.height, p, u)
  })
  return null
}

/** Dev-only: ?cam=px,py,pz,tx,ty,tz places the camera for inspection screenshots. */
function debugCamera(): number[] | null {
  if (!import.meta.env.DEV) return null
  const q = new URLSearchParams(window.location.search).get('cam')
  if (!q) return null
  const a = q.split(',').map(Number)
  return a.length === 6 && a.every(Number.isFinite) ? a : null
}

/** Drives the hero copy and the portfolio interface, which sits exactly on the 3D laptop display. */
function updateDom(camera: THREE.PerspectiveCamera, vw: number, vh: number, p: number, u: number) {
  const hero = journey.hero
  if (hero) {
    const o = 1 - smoothstep(0.02, 0.14, p)
    hero.style.opacity = String(o)
    hero.style.transform = `translate3d(0, ${(-1 + o) * 24}px, 0)`
    hero.style.visibility = o < 0.01 ? 'hidden' : 'visible'
    const scrim = document.querySelector<HTMLElement>('.stage__scrim')
    if (scrim) scrim.style.opacity = String(o)
  }
  const overlay = journey.overlay
  const screen = journey.screen
  if (!overlay || !screen) return
  // The 3D display shows the interface itself until the camera is close and nothing can occlude it.
  const op = smoothstep(0.8, 0.93, u)
  overlay.style.opacity = String(op)
  overlay.style.visibility = op < 0.005 ? 'hidden' : 'visible'
  const live = u > 0.985
  overlay.style.pointerEvents = live ? 'auto' : 'none'
  overlay.toggleAttribute('inert', !live) // keep the desktop out of the tab order until it is usable
  if (op < 0.005) return

  screen.updateWorldMatrix(true, false)
  const e = smoothstep(0.93, 1, u) // expansion from the laptop display to the full viewport
  const quad = local.map((l, i) => {
    corners[i].copy(l).applyMatrix4(screen.matrixWorld).project(camera)
    const x = (corners[i].x * 0.5 + 0.5) * vw
    const y = (0.5 - corners[i].y * 0.5) * vh
    const tx = i === 1 || i === 2 ? vw : 0
    const ty = i >= 2 ? vh : 0
    return [x + (tx - x) * e, y + (ty - y) * e] as const
  })
  const W = Math.round(SCREEN_W + (vw - SCREEN_W) * e)
  const H = Math.round(SCREEN_H + (vh - SCREEN_H) * e)
  if (overlay.dataset.w !== String(W) || overlay.dataset.h !== String(H)) {
    overlay.dataset.w = String(W)
    overlay.dataset.h = String(H)
    overlay.style.width = `${W}px`
    overlay.style.height = `${H}px`
  }
  const Hm = homography(
    [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ],
    quad,
  )
  overlay.style.transform = toMatrix3d(Hm)
}
