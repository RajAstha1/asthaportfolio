import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Bird: a lightweight procedural songbird built from grouped meshes.
 *
 *   root (position, orientation)
 *   └─ model (uniform scale)
 *      └─ body (bob / pitch)        fuselage + head + beak + eyes, one merged mesh
 *         ├─ shoulder L → arm L     inner wing
 *         │   └─ wrist L → hand L   outer wing (primaries)
 *         ├─ shoulder R → arm R → wrist R → hand R
 *         └─ tail                   fanned tail feathers
 *
 * Every wing joint is its own Object3D, so the two wings are posed independently. Geometry is built once per
 * palette and shared between birds; each bird owns one small material so it can glow on hover on its own.
 * The model faces +Z with +Y up; the wing on +X is the bird's left.
 */

export type Palette = {
  back: string
  belly: string
  wing: string
  flight: string
  tail: string
  beak: string
}

/** Muted, natural plumage that sits with the garden photograph and the warm interior. */
export const PALETTES: Palette[] = [
  // house sparrow: warm brown over a buff belly
  { back: '#7b5a3c', belly: '#cbb99a', wing: '#6c4b30', flight: '#4b3524', tail: '#5a4029', beak: '#4a3b2e' },
  // collared dove / dunnock: soft grey
  { back: '#8b8984', belly: '#c8c2b6', wing: '#767470', flight: '#55534f', tail: '#5e5c57', beak: '#3e3a35' },
  // greenfinch: subdued olive
  { back: '#7a7a4a', belly: '#b6b17c', wing: '#66663d', flight: '#4a4a2d', tail: '#555534', beak: '#8b7b60' },
]

const hash = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return s - Math.floor(s)
}
const smooth = (a: number, b: number, v: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

type Colors = Record<keyof Palette, THREE.Color>
const colors = (p: Palette): Colors => ({
  back: new THREE.Color(p.back),
  belly: new THREE.Color(p.belly),
  wing: new THREE.Color(p.wing),
  flight: new THREE.Color(p.flight),
  tail: new THREE.Color(p.tail),
  beak: new THREE.Color(p.beak),
})

/** Attach per-vertex colour (linear) and drop UVs so unlike primitives can be merged. */
function paint(geo: THREE.BufferGeometry, fn: (i: number, out: THREE.Color) => void) {
  const n = geo.attributes.position.count
  const arr = new Float32Array(n * 3)
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    fn(i, c)
    const j = hash(i, n, c.r * 9) * 0.12 - 0.06 // slight natural variation
    arr[i * 3] = THREE.MathUtils.clamp(c.r * (1 + j), 0, 1)
    arr[i * 3 + 1] = THREE.MathUtils.clamp(c.g * (1 + j), 0, 1)
    arr[i * 3 + 2] = THREE.MathUtils.clamp(c.b * (1 + j), 0, 1)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  geo.deleteAttribute('uv')
}

const headLift = (z: number) => 0.014 * smooth(0.0, 0.085, z)

/** Neck pivot, in body space: the head turns about this point. */
const HEAD_Z = 0.052
const HEAD_Y = headLift(HEAD_Z)

/** Torso: tail tip to the neck. The head is a separate mesh so it can stay level while the body bobs and banks. */
function buildBody(c: Colors) {
  // profile as (radius, axial position), tail tip to neck
  const profile = new THREE.SplineCurve(
    [
      [0.003, -0.075],
      [0.012, -0.062],
      [0.024, -0.04],
      [0.033, -0.012],
      [0.035, 0.012],
      [0.031, 0.038],
      [0.0265, 0.05],
      [0.021, 0.06],
      [0.009, 0.068],
    ].map(([r, a]) => new THREE.Vector2(r, a)),
  ).getPoints(22)
  const fuselage = new THREE.LatheGeometry(profile, 14)
  fuselage.rotateX(Math.PI / 2) // axis +Y becomes +Z (towards the beak)
  const pos = fuselage.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    pos.setX(i, pos.getX(i) * 0.93)
    pos.setY(i, pos.getY(i) * 0.96 + headLift(z))
  }
  fuselage.computeVertexNormals()
  const nrm = fuselage.attributes.normal
  paint(fuselage, (i, out) => {
    const z = pos.getZ(i)
    const ny = nrm.getY(i)
    out.copy(c.belly).lerp(c.back, smooth(-0.25, 0.35, ny))
    if (z < -0.052) out.lerp(c.flight, 0.45) // rump and under-tail
  })
  return fuselage
}

/** Head, beak and eyes, built around the neck pivot (HEAD_Y, HEAD_Z). */
function buildHead(c: Colors) {
  const cy = headLift(0.066) - HEAD_Y
  const cz = 0.066 - HEAD_Z
  const skull = new THREE.SphereGeometry(1, 16, 12)
  skull.scale(0.0235, 0.0235, 0.0255)
  skull.translate(0, cy, cz)
  const sn = skull.attributes.normal
  const sp = skull.attributes.position
  paint(skull, (i, out) => {
    const ny = sn.getY(i)
    out.copy(c.belly).lerp(c.back, smooth(-0.1, 0.45, ny))
    if (ny > 0.55) out.lerp(c.back, 0.4).multiplyScalar(0.9) // darker crown
    if (sp.getZ(i) < cz - 0.012 && ny < 0.3) out.lerp(c.belly, 0.5)
  })
  const beak = new THREE.ConeGeometry(0.0062, 0.022, 6)
  beak.rotateX(Math.PI / 2)
  beak.scale(0.85, 0.8, 1)
  beak.translate(0, cy - 0.0008, cz + 0.0255 + 0.006)
  paint(beak, (_i, out) => out.copy(c.beak))
  const eyes = [1, -1].map((side) => {
    const e = new THREE.SphereGeometry(0.0033, 8, 6)
    e.translate(side * 0.0212, cy + 0.0035, cz + 0.0035)
    paint(e, (_i, out) => out.set('#14100c'))
    return e
  })
  const parts = [skull, beak, ...eyes]
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

const WING = {
  arm: { span: 0.07, nx: 5 },
  hand: { span: 0.078, nx: 6 },
}

/** One wing segment as a lightly cambered grid with a feathered (scalloped) trailing edge. */
function buildWingPart(kind: 'arm' | 'hand', side: 1 | -1, c: Colors) {
  const { span, nx } = WING[kind]
  const nz = 4
  const verts: number[] = []
  const cols: number[] = []
  const idx: number[] = []
  const col = new THREE.Color()
  for (let i = 0; i <= nx; i++) {
    const u = i / nx
    const le = kind === 'arm' ? 0.018 - 0.006 * u : 0.012 - 0.052 * Math.pow(u, 1.7)
    const chord = kind === 'arm' ? 0.068 - 0.01 * u : 0.058 * (1 - Math.pow(u, 2.1)) + 0.01 * u
    const scallop = (i % 2 ? 0 : 1) * (kind === 'hand' ? 0.0078 : 0.0055) * (i === 0 ? 0 : 1)
    const te = le - chord + scallop
    for (let j = 0; j <= nz; j++) {
      const v = j / nz // 0 trailing edge .. 1 leading edge
      verts.push(side * u * span, 0.0075 * Math.sin(Math.PI * v) * (1 - 0.5 * u) - (kind === 'hand' ? 0.006 * u * u : 0), te + (le - te) * v)
      col.copy(c.wing).lerp(c.flight, smooth(0.6, 0.12, v) * 0.9)
      if (kind === 'arm' && v > 0.5 && v < 0.68) col.lerp(c.belly, 0.2) // pale wing-bar
      if (kind === 'hand') col.lerp(c.flight, Math.pow(u, 2) * 0.7)
      const n = hash(i, j, side + (kind === 'arm' ? 0 : 7)) * 0.1 - 0.05
      cols.push(col.r * (1 + n), col.g * (1 + n), col.b * (1 + n))
    }
  }
  const at = (i: number, j: number) => i * (nz + 1) + j
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const a = at(i, j)
      const b = at(i + 1, j)
      const cc = at(i + 1, j + 1)
      const d = at(i, j + 1)
      // winding chosen so the top face is +Y on both wings
      if (side > 0) idx.push(a, cc, b, a, d, cc)
      else idx.push(a, b, cc, a, cc, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const TAIL_LEN = 0.085

function buildTail(c: Colors) {
  const ns = 5
  const nc = 6
  const verts: number[] = []
  const cols: number[] = []
  const idx: number[] = []
  const col = new THREE.Color()
  for (let i = 0; i <= ns; i++) {
    const s = i / ns
    const half = 0.007 + 0.03 * Math.pow(s, 0.85)
    for (let k = 0; k <= nc; k++) {
      const t = (k / nc) * 2 - 1
      verts.push(t * half, -0.003 * s - 0.005 * t * t * s, -s * TAIL_LEN * (1 - 0.1 * t * t))
      col.copy(c.tail).lerp(c.belly, 0.3 * Math.pow(Math.abs(t), 3) * s)
      if (s > 0.82) col.multiplyScalar(0.78) // darker terminal band
      const n = hash(i, k, 3) * 0.1 - 0.05
      cols.push(col.r * (1 + n), col.g * (1 + n), col.b * (1 + n))
    }
  }
  for (let i = 0; i < ns; i++) {
    for (let k = 0; k < nc; k++) {
      const a = i * (nc + 1) + k
      idx.push(a, a + 1, a + nc + 2, a, a + nc + 2, a + nc + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

type Shared = { body: THREE.BufferGeometry; head: THREE.BufferGeometry; tail: THREE.BufferGeometry; arm: THREE.BufferGeometry[]; hand: THREE.BufferGeometry[] }
const cache = new Map<number, Shared>()

function shared(paletteIndex: number): Shared {
  let s = cache.get(paletteIndex)
  if (!s) {
    const c = colors(PALETTES[paletteIndex % PALETTES.length])
    s = {
      body: buildBody(c),
      head: buildHead(c),
      tail: buildTail(c),
      arm: [buildWingPart('arm', 1, c), buildWingPart('arm', -1, c)],
      hand: [buildWingPart('hand', 1, c), buildWingPart('hand', -1, c)],
    }
    cache.set(paletteIndex, s)
  }
  return s
}

/** Free the shared geometry (the flock calls this when the scene unmounts). */
export function disposeBirdGeometry() {
  cache.forEach((s) => [s.body, s.head, s.tail, ...s.arm, ...s.hand].forEach((g) => g.dispose()))
  cache.clear()
}

/**
 * Standard PBR plus a small self-lit term. The sun sits behind the window and the interior image-based light
 * faces into the room, so birds outdoors would otherwise read as dark cut-outs; the term follows the garden
 * photograph's brightness. `uGlow` is the warm hover/selected cue.
 */
function makeMaterial() {
  const uniforms = { uFill: { value: 0.25 }, uGlow: { value: 0 } }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFill = uniforms.uFill
    sh.uniforms.uGlow = uniforms.uGlow
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uFill;\nuniform float uGlow;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uFill + vec3(1.0, 0.62, 0.3) * uGlow;')
  }
  m.customProgramCacheKey = () => 'bird-fill'
  return { material: m, uniforms }
}

/** Everything the animation needs for one frame. Angles are radians; weights are 0..1. */
export type Pose = {
  /** shared wing-beat phase (radians) */
  phase: number
  /** independent small phase offsets and amplitude scales for the two wings */
  wingPhase: [number, number]
  wingAmp: [number, number]
  /** 0 gliding .. 1 full flapping (a small value is a gently fluttering, held bird) */
  flap: number
  /** 0 open .. 1 folded against the body */
  fold: number
  tailPitch: number
  tailYaw: number
  tailSpread: number
  /** head stabilisation, added to the counter-rotation of the body's own bob */
  headPitch: number
  headRoll: number
  glow: number
  fill: number
}

/**
 * Wing kinematics (per wing, about its own shoulder):
 *   z  elevation: a downstroke from ~+55 deg above the body line to ~-30 deg below it, skewed so the downstroke is
 *      the quicker, more forceful half;
 *   y  sweep: wings are carried swept back and pull further back on the upstroke;
 *   x  twist of the leading edge, in step with the stroke.
 * The hand (outer wing) lags the arm by ~70 deg, so on the downstroke the tip trails up and on the upstroke it
 * droops and flexes toward the body, which is what makes the wing read as a limb and not a rotor blade.
 */
export class BirdRig {
  readonly root = new THREE.Group()
  readonly model = new THREE.Group()
  readonly body = new THREE.Group()
  readonly head = new THREE.Group()
  readonly shoulder: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()]
  readonly wrist: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()]
  readonly tail = new THREE.Group()
  private readonly uniforms: ReturnType<typeof makeMaterial>['uniforms']
  private readonly material: THREE.MeshStandardMaterial

  constructor(paletteIndex: number) {
    const g = shared(paletteIndex)
    const { material, uniforms } = makeMaterial()
    this.material = material
    this.uniforms = uniforms
    const mesh = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, material)
      m.castShadow = false // outdoors: no shadows thrown into the room
      m.receiveShadow = false
      return m
    }
    this.root.name = 'bird'
    this.body.add(mesh(g.body))
    this.head.position.set(0, HEAD_Y, HEAD_Z)
    this.head.add(mesh(g.head))
    this.body.add(this.head)
    for (let w = 0; w < 2; w++) {
      const side = w === 0 ? 1 : -1
      // shoulders sit high on the flanks, just behind the neck
      this.shoulder[w].position.set(side * 0.014, 0.016, 0.02)
      this.shoulder[w].add(mesh(g.arm[w]))
      this.wrist[w].position.set(side * WING.arm.span, 0, 0)
      this.wrist[w].add(mesh(g.hand[w]))
      this.shoulder[w].add(this.wrist[w])
      this.body.add(this.shoulder[w])
    }
    this.tail.position.set(0, 0.0, -0.066)
    this.tail.add(mesh(g.tail))
    this.body.add(this.tail)
    this.model.add(this.body)
    this.root.add(this.model)
  }

  /** Pose wings, tail, head and body for this frame. */
  pose(p: Pose) {
    const { flap, fold } = p
    const half = (0.1 + 0.58 * flap) * (1 - 0.5 * fold) // half the stroke range
    const mid = (0.14 + 0.1 * flap) * (1 - fold) - 0.6 * fold // mean elevation: a shallow V when gliding
    for (let w = 0; w < 2; w++) {
      const s = w === 0 ? 1 : -1
      const phi = p.phase + p.wingPhase[w]
      const stroke = Math.sin(phi) - 0.12 * Math.sin(2 * phi) // +1 top of the upstroke, -1 bottom of the downstroke
      const cosP = Math.cos(phi)
      const amp = p.wingAmp[w]
      this.shoulder[w].rotation.set(0.16 * cosP * flap * (1 - fold), s * (0.2 + 0.1 * cosP * flap + fold * 0.7), s * (mid + half * stroke * amp))
      const up = Math.max(0, cosP) * flap
      this.wrist[w].rotation.set(0, s * (0.05 + fold * 1.55 + 0.42 * up), s * 0.6 * half * Math.sin(phi - 1.25) * amp)
    }
    // the body lifts on the downstroke and rocks gently; the head counter-rotates to stay steady
    this.body.position.y = 0.0045 * flap * Math.cos(p.phase - 2.0)
    this.body.rotation.x = 0.05 * flap * Math.cos(p.phase)
    this.head.rotation.set(-this.body.rotation.x * 0.85 + p.headPitch, 0, p.headRoll)
    this.tail.rotation.set(p.tailPitch + 0.07 * flap * Math.sin(p.phase + 0.6), p.tailYaw, p.tailYaw * 0.4)
    this.tail.scale.x = 1 + p.tailSpread
    this.uniforms.uGlow.value = p.glow
    this.uniforms.uFill.value = p.fill
  }

  dispose() {
    this.material.dispose()
  }
}
