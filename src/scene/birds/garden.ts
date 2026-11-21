import * as THREE from 'three'
import { FRAME_BAR, GLASS_Z, WINDOW } from '../layout'

/**
 * GardenFlightRegion: the volume of "outside" the birds may occupy.
 *
 * It is the pyramid of space seen through the window opening from the opening wide shot, cut off behind the
 * glass (so nothing enters the room or touches the frame) and in the distance. Because it is a pyramid, a bird
 * kept inside it is visible inside the window frame from the hero view at every depth.
 */

/** Where the hero camera sits (CameraRig waypoint A); the region is the window opening projected away from it. */
const EYE = new THREE.Vector3(0.1, 0.5, 1.55)
/** Clearance from the frame bars, in window-plane metres. */
const INSET = FRAME_BAR + 0.035
/** Nearest and furthest depth, in world z. The wall's outer face is at -0.82 and the glass at -0.71. */
export const Z_NEAR = GLASS_Z - 0.34
export const Z_FAR = GLASS_Z - 2.5

const DEPTH_TO_GLASS = EYE.z - GLASS_Z

export type Bounds = { x0: number; x1: number; y0: number; y1: number }

/** Allowed x/y range at world depth z, shrunk by a bird radius so a body never overlaps the frame on screen. */
export function boundsAt(z: number, radius: number, out: Bounds): Bounds {
  const s = (EYE.z - z) / DEPTH_TO_GLASS // perspective scale of the window opening at this depth
  out.x0 = EYE.x + (WINDOW.x0 + INSET - EYE.x) * s + radius
  out.x1 = EYE.x + (WINDOW.x1 - INSET - EYE.x) * s - radius
  out.y0 = EYE.y + (WINDOW.y0 + INSET - EYE.y) * s + radius
  out.y1 = EYE.y + (WINDOW.y1 - INSET - EYE.y) * s - radius
  return out
}

const b = { x0: 0, x1: 0, y0: 0, y1: 0 }

/** Hard-constrain a position to the region. Returns true when the position had to move. */
export function clampToGarden(p: THREE.Vector3, radius = 0.07): boolean {
  const z = THREE.MathUtils.clamp(p.z, Z_FAR, Z_NEAR - radius * 0.5)
  boundsAt(z, radius, b)
  const x = THREE.MathUtils.clamp(p.x, b.x0, b.x1)
  const y = THREE.MathUtils.clamp(p.y, b.y0, b.y1)
  const moved = x !== p.x || y !== p.y || z !== p.z
  p.set(x, y, z)
  return moved
}

/**
 * Gentle inward acceleration near the edges of the region (m/s^2), so birds curve away from the frame
 * rather than meeting it. Zero in the interior.
 */
export function boundaryAccel(p: THREE.Vector3, radius: number, margin: number, strength: number, out: THREE.Vector3): THREE.Vector3 {
  boundsAt(p.z, radius, b)
  const ramp = (d: number) => {
    const t = THREE.MathUtils.clamp(1 - d / margin, 0, 1)
    return t * t
  }
  out.set(
    (ramp(p.x - b.x0) - ramp(b.x1 - p.x)) * strength,
    (ramp(p.y - b.y0) - ramp(b.y1 - p.y)) * strength,
    (ramp(p.z - Z_FAR) - ramp(Z_NEAR - p.z)) * strength,
  )
  return out
}

/** Map normalised coordinates (0..1 across the opening, height and depth) to a world position. */
export function fromNormalized(u: number, v: number, w: number, radius: number, out: THREE.Vector3): THREE.Vector3 {
  const z = Z_NEAR + (Z_FAR - Z_NEAR) * w
  boundsAt(z, radius, b)
  return out.set(b.x0 + (b.x1 - b.x0) * u, b.y0 + (b.y1 - b.y0) * v, z)
}

export function toNormalized(p: THREE.Vector3, radius: number, out: { u: number; v: number; w: number }) {
  boundsAt(p.z, radius, b)
  out.u = (p.x - b.x0) / (b.x1 - b.x0)
  out.v = (p.y - b.y0) / (b.y1 - b.y0)
  out.w = (p.z - Z_NEAR) / (Z_FAR - Z_NEAR)
  return out
}

const hit = new THREE.Vector3()
const glassPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GLASS_Z)

/**
 * True when a view ray passes through the window opening. A bird is only grabbable where it can actually be
 * seen: a ray that meets the wall or the frame bars instead is blocked, so birds behind them cannot be picked.
 */
export function rayThroughOpening(ray: THREE.Ray): boolean {
  if (!ray.intersectPlane(glassPlane, hit)) return false
  const m = FRAME_BAR * 0.6
  return hit.x > WINDOW.x0 + m && hit.x < WINDOW.x1 - m && hit.y > WINDOW.y0 + m && hit.y < WINDOW.y1 - m
}
