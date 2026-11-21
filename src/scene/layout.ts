/**
 * World layout, in metres. The desk surface is y = 0, the camera looks down -z,
 * the window is in the back wall (z = WALL_Z) on the right and the bookshelf is on the left.
 */
export const WALL_Z = -0.62
export const FLOOR_Y = -0.65

/** Laptop placement on the desk. The screen faces slightly toward camera-left. */
export const LAPTOP = { x: 0.5, z: -0.1, yaw: -0.3, scale: 1.25 }

/** Laptop dimensions (laptop-local metres, before LAPTOP.scale): a 13-inch class aluminium notebook. */
export const LAPTOP_DIM = {
  w: 0.31,
  d: 0.215,
  t: 0.0155,
  lidH: 0.215,
  lidT: 0.005,
  /** the lid leans back 15 degrees past vertical */
  lidTilt: -0.262,
  /** display panel, 16:10 */
  screenW: 0.298,
  screenH: 0.18625,
  /** display centre inside the lid frame (above the bottom bezel) */
  screenY: 0.11,
}

/** Display centre (laptop-local, before scale) and unit normal, derived from the lid hinge and tilt. */
export function laptopScreenLocal() {
  const { d, t, lidTilt, screenY } = LAPTOP_DIM
  const hinge = { y: t + 0.001, z: -d / 2 + 0.004 }
  const lz = 0.0032
  const c = Math.cos(lidTilt)
  const s = Math.sin(lidTilt)
  return {
    y: hinge.y + screenY * c - lz * s,
    z: hinge.z + screenY * s + lz * c,
    ny: -s,
    nz: c,
  }
}

export const WINDOW = { x0: 0.12, x1: 0.98, y0: 0.3, y1: 1.05 }
/** Window frame bar width and the z of the glass pane / frame centre line. */
export const FRAME_BAR = 0.05
export const GLASS_Z = WALL_Z - 0.09
