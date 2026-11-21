import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from './models'

/**
 * Procedural re-arrangement of the Poly Haven wildflower models.
 *
 * The source models (flower_ursinia, celandine_01) are whole rosettes lying on the ground. Each file
 * is one mesh made of many loose pieces (stems, leaves, petals). Placing them whole, tilted at random,
 * is what made the old bouquet look tangled. Here every mesh is taken apart into "branches": a stem,
 * its flower head or leaf blade, and anything attached to it. Each branch is then reoriented as a
 * rigid body so that
 *   - the flower face (or leaf upper surface) points up and slightly outward,
 *   - the stem leaves the neck of the vase and arcs outward in a chosen direction,
 *   - nothing passes through the vase wall, and stems do not run through other flower heads.
 * All of it is deterministic (seeded), so the result is identical on every load.
 */

// ---------------------------------------------------------------- vase (vase-local metres)
const RIM_Y = 0.31
/** [y, inner radius, outer radius] measured from the ceramic_vase_02 mesh. */
const VASE: [number, number, number][] = [
  [0.0, 0.0, 0.105],
  [0.22, 0.097, 0.105],
  [0.23, 0.09, 0.1],
  [0.24, 0.081, 0.092],
  [0.25, 0.072, 0.082],
  [0.26, 0.065, 0.073],
  [0.27, 0.063, 0.069],
  [0.28, 0.064, 0.07],
  [0.29, 0.067, 0.073],
  [0.3, 0.071, 0.078],
  [0.31, 0.073, 0.079],
]
function vaseWall(y: number): [number, number] {
  if (y <= VASE[0][0]) return [VASE[0][1], VASE[0][2]]
  for (let i = 1; i < VASE.length; i++) {
    if (y <= VASE[i][0]) {
      const a = VASE[i - 1]
      const b = VASE[i]
      const t = (y - a[0]) / (b[0] - a[0])
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
    }
  }
  return [VASE[VASE.length - 1][1], VASE[VASE.length - 1][2]]
}

// ---------------------------------------------------------------- branch extraction
export interface Branch {
  /** Source model name, used to pick the material. */
  src: string
  kind: 'flower' | 'leaf'
  /** Geometry with the stem base moved to the origin. */
  geo: THREE.BufferGeometry
  /** Sampled vertices (rebased) used for collision tests. */
  pts: THREE.Vector3[]
  /** Anchor: centre of the flower head, or of the leaf tip region. */
  head: THREE.Vector3
  /** Unit normal of the flower face / leaf upper surface, in the source frame. */
  normal: THREE.Vector3
  headR: number
}

const _v = new THREE.Vector3()

/** Smallest-variance axis of a point set (the normal of a flat head or blade). */
function flatNormal(pts: THREE.Vector3[], centre: THREE.Vector3): THREE.Vector3 {
  const c = [0, 0, 0, 0, 0, 0] // xx xy xz yy yz zz
  for (const p of pts) {
    _v.copy(p).sub(centre)
    c[0] += _v.x * _v.x
    c[1] += _v.x * _v.y
    c[2] += _v.x * _v.z
    c[3] += _v.y * _v.y
    c[4] += _v.y * _v.z
    c[5] += _v.z * _v.z
  }
  const t = c[0] + c[3] + c[5]
  // power iteration on (tI - C): its dominant direction is C's smallest
  let x = 0.31
  let y = 0.83
  let z = 0.47
  for (let i = 0; i < 60; i++) {
    const nx = t * x - (c[0] * x + c[1] * y + c[2] * z)
    const ny = t * y - (c[1] * x + c[3] * y + c[4] * z)
    const nz = t * z - (c[2] * x + c[4] * y + c[5] * z)
    const l = Math.hypot(nx, ny, nz) || 1
    x = nx / l
    y = ny / l
    z = nz / l
  }
  return new THREE.Vector3(x, y, z)
}

/** Which texels of the atlas are flower petals (orange daisy, yellow celandine). */
function petalSampler(tex: THREE.Texture | null) {
  const img = tex?.image as CanvasImageSource & { width: number; height: number } | undefined
  if (!img) return () => false
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0)
  const data = g.getImageData(0, 0, c.width, c.height).data
  return (u: number, v: number) => {
    const x = Math.min(c.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * c.width)))
    const y = Math.min(c.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * c.height)))
    const i = (y * c.width + x) * 4
    const r = data[i]
    const gr = data[i + 1]
    const b = data[i + 2]
    const orange = r > 150 && gr > 70 && gr < 175 && b < 100 && r - gr > 50
    const yellow = r > 170 && gr > 150 && b < 90
    return orange || yellow
  }
}

export function extractBranches(srcName: string, mesh: THREE.Mesh): Branch[] {
  const geo = mesh.geometry as THREE.BufferGeometry
  const posA = geo.getAttribute('position')
  const nrmA = geo.getAttribute('normal')
  const uvA = geo.getAttribute('uv')
  const index = geo.getIndex()
  if (!index) return []
  const N = posA.count
  const map = (mesh.material as THREE.MeshStandardMaterial).map ?? null
  const isPetal = petalSampler(map)

  // 1. weld coincident vertices (UV seams) and union the ones joined by triangles
  const weld = new Map<string, number>()
  const rep = new Int32Array(N)
  for (let i = 0; i < N; i++) {
    const k = `${Math.round(posA.getX(i) * 1e4)},${Math.round(posA.getY(i) * 1e4)},${Math.round(posA.getZ(i) * 1e4)}`
    const j = weld.get(k)
    if (j === undefined) {
      weld.set(k, i)
      rep[i] = i
    } else rep[i] = j
  }
  const parent = new Int32Array(N).map((_, i) => i)
  const find = (a: number) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]]
      a = parent[a]
    }
    return a
  }
  const union = (a: number, b: number) => {
    a = find(a)
    b = find(b)
    if (a !== b) parent[a] = b
  }
  for (let t = 0; t < index.count; t += 3) {
    union(rep[index.getX(t)], rep[index.getX(t + 1)])
    union(rep[index.getX(t)], rep[index.getX(t + 2)])
  }

  // 2. join pieces that touch (a stem meeting its petals), ignoring the shared root at the origin
  const EPS = 0.002
  const ROOT = 0.02
  const cell = new Map<string, number[]>()
  for (let i = 0; i < N; i++) {
    const x = posA.getX(i)
    const y = posA.getY(i)
    const z = posA.getZ(i)
    if (Math.hypot(x, y, z) < ROOT) continue
    const cx = Math.floor(x / EPS)
    const cy = Math.floor(y / EPS)
    const cz = Math.floor(z / EPS)
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const l = cell.get(`${cx + dx},${cy + dy},${cz + dz}`)
          if (!l) continue
          for (const j of l) {
            if (Math.hypot(x - posA.getX(j), y - posA.getY(j), z - posA.getZ(j)) < EPS) union(rep[i], rep[j])
          }
        }
    const k = `${cx},${cy},${cz}`
    const l = cell.get(k)
    if (l) l.push(i)
    else cell.set(k, [i])
  }

  // 3. gather clusters
  const verts = new Map<number, number[]>()
  for (let i = 0; i < N; i++) {
    const r = find(rep[i])
    const l = verts.get(r)
    if (l) l.push(i)
    else verts.set(r, [i])
  }
  const tris = new Map<number, number[]>()
  for (let t = 0; t < index.count; t += 3) {
    const r = find(rep[index.getX(t)])
    const l = tris.get(r)
    if (l) l.push(t)
    else tris.set(r, [t])
  }

  const out: Branch[] = []
  verts.forEach((vs, root) => {
    if (vs.length < 40) return
    // base = vertex nearest the origin; loose pieces that never touched the root are discarded
    let base = vs[0]
    let bd = Infinity
    for (const i of vs) {
      const d = Math.hypot(posA.getX(i), posA.getY(i), posA.getZ(i))
      if (d < bd) {
        bd = d
        base = i
      }
    }
    if (bd > 0.03) return
    const b = new THREE.Vector3(posA.getX(base), posA.getY(base), posA.getZ(base))

    const local = new Map<number, number>()
    const P: number[] = []
    const Nn: number[] = []
    const U: number[] = []
    const all: THREE.Vector3[] = []
    const petals: THREE.Vector3[] = []
    const stemPts: THREE.Vector3[] = []
    vs.forEach((i, k) => {
      local.set(i, k)
      const p = new THREE.Vector3(posA.getX(i) - b.x, posA.getY(i) - b.y, posA.getZ(i) - b.z)
      P.push(p.x, p.y, p.z)
      Nn.push(nrmA.getX(i), nrmA.getY(i), nrmA.getZ(i))
      U.push(uvA.getX(i), uvA.getY(i))
      all.push(p)
      if (isPetal(uvA.getX(i), uvA.getY(i))) petals.push(p)
      else stemPts.push(p)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
    const idx: number[] = []
    for (const t of tris.get(root) ?? []) idx.push(local.get(index.getX(t))!, local.get(index.getX(t + 1))!, local.get(index.getX(t + 2))!)
    g.setIndex(idx)

    let kind: Branch['kind']
    let head = new THREE.Vector3()
    let headSet: THREE.Vector3[]
    let headR = 0
    if (petals.length >= 12) {
      kind = 'flower'
      // the head is the petal blob farthest from the root
      let seed = petals[0]
      for (const p of petals) if (p.length() > seed.length()) seed = p
      headSet = petals.filter((p) => p.distanceTo(seed) < 0.06)
      headSet.forEach((p) => head.add(p))
      head.multiplyScalar(1 / headSet.length)
      headSet.forEach((p) => (headR = Math.max(headR, p.distanceTo(head))))
    } else {
      kind = 'leaf'
      // the blade is the far end of the piece
      let far = 0
      for (const p of all) far = Math.max(far, p.length())
      headSet = all.filter((p) => p.length() > far * 0.55)
      headSet.forEach((p) => head.add(p))
      head.multiplyScalar(1 / headSet.length)
      headSet.forEach((p) => (headR = Math.max(headR, p.distanceTo(head))))
    }
    if (head.length() < 0.03) return

    const normal = flatNormal(headSet, head)
    if (kind === 'flower') {
      // face the way the stem points on arrival: away from the stem material just behind the head
      const behind = stemPts.filter((p) => p.distanceTo(head) < headR * 1.5)
      if (behind.length) {
        const s = new THREE.Vector3()
        behind.forEach((p) => s.add(p))
        s.multiplyScalar(1 / behind.length)
        if (normal.dot(head.clone().sub(s)) < 0) normal.negate()
      } else if (normal.y < 0) normal.negate()
    } else if (normal.y < 0) normal.negate() // upper surface of a leaf faces the sky in the source

    const pts: THREE.Vector3[] = []
    for (let i = 0; i < all.length; i += 2) pts.push(all[i])
    out.push({ src: srcName, kind, geo: g, pts, head, normal, headR })
  })
  return out
}

// ---------------------------------------------------------------- placement
export interface Placed {
  branch: Branch
  matrix: THREE.Matrix4
  /** Head centre / radius in vase space. */
  head: THREE.Vector3
  headR: number
  kind: Branch['kind']
  pts: THREE.Vector3[]
}

interface Slot {
  kind: Branch['kind']
  azimuth: number
  /** Where the stem enters the neck: radius from the vase axis and height. */
  r0: number
  y0: number
  /** Outward lean of the face (0 = straight up). */
  lean: number
  scale: number
}

const UP = new THREE.Vector3(0, 1, 0)
const MAX_RADIUS = 0.21
const MAX_Y = 0.72

function transformFor(b: Branch, s: Slot, lift: number, shrink: number, tipUp: number): THREE.Matrix4 {
  const dir = new THREE.Vector3(Math.cos(s.azimuth), 0, Math.sin(s.azimuth))
  // desired face direction: up, leaning outward
  const lean = Math.max(0, s.lean - tipUp)
  const h = UP.clone().multiplyScalar(Math.cos(lean)).addScaledVector(dir, Math.sin(lean)).normalize()
  const q1 = new THREE.Quaternion().setFromUnitVectors(b.normal, h)
  // spin about the face direction so the stem runs out along the chosen azimuth
  const c1 = b.head.clone().applyQuaternion(q1)
  const c1p = c1.addScaledVector(h, -c1.dot(h))
  const tp = dir.clone().addScaledVector(h, -dir.dot(h))
  let q = q1
  if (c1p.lengthSq() > 1e-8 && tp.lengthSq() > 1e-8) {
    c1p.normalize()
    tp.normalize()
    const ang = Math.atan2(h.dot(new THREE.Vector3().crossVectors(c1p, tp)), c1p.dot(tp))
    q = new THREE.Quaternion().setFromAxisAngle(h, ang).multiply(q1)
  }
  const pos = new THREE.Vector3(Math.cos(s.azimuth + 0.4) * s.r0, s.y0 + lift, Math.sin(s.azimuth + 0.4) * s.r0)
  return new THREE.Matrix4().compose(pos, q, new THREE.Vector3().setScalar(s.scale * shrink))
}

function fits(b: Branch, m: Matrix4Like, placed: Placed[]): { ok: boolean; head: THREE.Vector3; headR: number; pts: THREE.Vector3[] } {
  const head = b.head.clone().applyMatrix4(m)
  const sc = new THREE.Vector3().setFromMatrixScale(m).x
  const headR = b.headR * sc
  const pts: THREE.Vector3[] = []
  let ok = true
  for (const p of b.pts) {
    const w = p.clone().applyMatrix4(m)
    pts.push(w)
    const r = Math.hypot(w.x, w.z)
    if (r > MAX_RADIUS || w.y > MAX_Y) ok = false
    if (w.y < RIM_Y + 0.004) {
      const [inner, outer] = vaseWall(w.y)
      // below the rim a point must be clearly inside the neck. Outside the body it may only rest on
      // the rim, so nothing hangs down the outside of the vase or sits flat against the glaze.
      if (r > inner - 0.004) {
        if (r < outer + 0.03 || w.y < RIM_Y - 0.015) ok = false
      }
    }
    if (!ok) break
  }
  if (!ok) return { ok, head, headR, pts }
  for (const o of placed) {
    if (b.kind === 'flower' && o.kind === 'flower' && head.distanceTo(o.head) < (headR + o.headR) * 0.95) return { ok: false, head, headR, pts }
    if (o.kind === 'flower') for (const w of pts) if (w.distanceTo(o.head) < o.headR * 0.9) return { ok: false, head, headR, pts }
    if (b.kind === 'flower') for (const w of o.pts) if (w.distanceTo(head) < headR * 0.9) return { ok: false, head, headR, pts }
  }
  return { ok: true, head, headR, pts }
}
type Matrix4Like = THREE.Matrix4

/** Lay out the bouquet. `pool` holds every branch from the source models. */
export function arrange(pool: Branch[], seed = 11): Placed[] {
  const rand = rng(seed)
  const flowers = pool.filter((b) => b.kind === 'flower').sort((a, b) => b.head.y - a.head.y)
  const leaves = pool.filter((b) => b.kind === 'leaf')
  const placed: Placed[] = []
  const GOLD = 2.399963

  const slots: Slot[] = []
  // flowers: upper, middle and outer layers, azimuths spread by the golden angle (never a regular ring)
  const layers = [
    { n: 4, y0: 0.23, r0: 0.012, lean: 0.12, scale: [1.05, 1.25] },
    { n: 5, y0: 0.27, r0: 0.02, lean: 0.35, scale: [0.95, 1.1] },
    { n: 4, y0: 0.3, r0: 0.03, lean: 0.6, scale: [0.9, 1.0] },
  ]
  let k = 0
  for (const L of layers)
    for (let i = 0; i < L.n; i++, k++)
      slots.push({ kind: 'flower', azimuth: k * GOLD + rand() * 0.35, r0: L.r0, y0: L.y0 + rand() * 0.015, lean: L.lean + rand() * 0.12, scale: L.scale[0] + rand() * (L.scale[1] - L.scale[0]) })
  // leaves: dense low layer at the rim, a few higher between the stems
  for (let i = 0; i < 16; i++, k++)
    slots.push({ kind: 'leaf', azimuth: k * GOLD + rand() * 0.5, r0: 0.03 + rand() * 0.015, y0: 0.29 + rand() * 0.02, lean: 0.35 + rand() * 0.5, scale: 0.8 + rand() * 0.35 })
  for (let i = 0; i < 8; i++, k++)
    slots.push({ kind: 'leaf', azimuth: k * GOLD + rand() * 0.5, r0: 0.015, y0: 0.26 + rand() * 0.02, lean: 0.25 + rand() * 0.4, scale: 0.75 + rand() * 0.3 })

  const used = new Set<Branch>()
  for (const slot of slots) {
    const cands = (slot.kind === 'flower' ? flowers : leaves).filter((b) => !used.has(b))
    // try candidates in a seeded order; first one that fits wins
    const order = cands.map((b, i) => ({ b, key: (i * 7919 + Math.floor(slot.azimuth * 997)) % 1013 })).sort((a, b) => a.key - b.key)
    let done = false
    for (const { b } of order) {
      for (const shrink of [1, 0.88, 0.76]) {
        for (let lift = 0; lift <= 0.1 && !done; lift += 0.01) {
          for (const tipUp of [0, 0.15]) {
            const m = transformFor(b, slot, lift, shrink, tipUp)
            const r = fits(b, m, placed)
            if (r.ok) {
              placed.push({ branch: b, matrix: m, head: r.head, headR: r.headR, kind: b.kind, pts: r.pts })
              used.add(b)
              done = true
              break
            }
          }
        }
        if (done) break
      }
      if (done) break
    }
  }
  return placed
}

/** Bake placed branches into one mesh per source model (shares that model's material). */
export function bake(placed: Placed[], materials: Record<string, THREE.Material>): THREE.Mesh[] {
  const by = new Map<string, THREE.BufferGeometry[]>()
  for (const p of placed) {
    const g = p.branch.geo.clone()
    g.applyMatrix4(p.matrix)
    const l = by.get(p.branch.src)
    if (l) l.push(g)
    else by.set(p.branch.src, [g])
  }
  const meshes: THREE.Mesh[] = []
  by.forEach((gs, src) => {
    const merged = mergeGeometries(gs, false)
    if (!merged) return
    const m = new THREE.Mesh(merged, materials[src])
    m.castShadow = true
    m.receiveShadow = true
    meshes.push(m)
  })
  return meshes
}
