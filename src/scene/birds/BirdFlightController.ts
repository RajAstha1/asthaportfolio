import * as THREE from 'three'
import { BirdRig, type Pose } from './Bird'
import { boundaryAccel, clampToGarden, fromNormalized, rayThroughOpening } from './garden'

/**
 * BirdFlightController: curved, banked flight through the garden, a loose flock, and the user hold / release.
 *
 * Convention (matches the rig in Bird.ts): a bird faces +Z in its own space, +Y is up, +X is its left. Its
 * heading `fwd` is the single source of truth for orientation: the rig is oriented from `fwd` (plus bank and a
 * little pitch), position is advanced along `fwd`, and the speed is a separate scalar. A bird can therefore
 * never fly sideways or point away from its path, and it never stops: it flies at a cruising speed that eases
 * up and down, and turns at a limited rate toward a series of waypoints.
 *
 *   flying    free flight
 *   selected  held by the user, not moving
 *   dragged   held by the user and being moved
 *
 * All motion is time-based (seconds), integrated with a clamped dt, and allocation-free per frame.
 */

export type BirdPhase = 'flying' | 'selected' | 'dragged'

const UP = new THREE.Vector3(0, 1, 0)
const RADIUS = 0.085 // keep-out radius against the region edge, in metres at scale 1
const TAU = Math.PI * 2
const MAX_CLIMB = 0.34 // largest sine of the climb / dive angle
const NEIGHBOUR = 1.3
const SEPARATION = 0.4

/** Per-bird character. Depth bands keep the three at clearly different distances from the window. */
const PERSONALITIES = [
  { depth: 0.24, scale: 0.72, cruise: 0.56, turn: 1.9, flapHz: 5.1, hush: 0.9, side: 1 },
  { depth: 0.5, scale: 0.8, cruise: 0.68, turn: 2.1, flapHz: 6.0, hush: 1.0, side: -1 },
  { depth: 0.76, scale: 0.88, cruise: 0.8, turn: 2.3, flapHz: 6.9, hush: 1.1, side: 1 },
] as const

/** Deterministic random so every load has the same choreography. */
function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class BirdAgent {
  readonly pos = new THREE.Vector3()
  readonly vel = new THREE.Vector3()
  readonly fwd = new THREE.Vector3(0, 0, 1)
  readonly waypoint = new THREE.Vector3()
  readonly holdTarget = new THREE.Vector3()
  phase: BirdPhase = 'flying'
  speed = 0.6
  // personality
  readonly scale: number
  readonly cruise: number
  readonly maxTurn: number
  readonly flapHz: number
  readonly depth: number
  readonly seed: number
  // flight state
  wpT = 0
  turnRate = 0
  steer = 1 // 0 just released .. 1 fully back under autonomous control
  takeoff = 1
  flapOn = true
  flapT = 1
  hovered = false
  keyboard = false
  // eased pose state
  flap = 1
  fold = 0
  glow = 0
  freq = 6
  phaseAngle = 0
  bank = 0
  pitchExtra = 0
  readonly wingPhase: [number, number] = [0, 0]
  readonly wingAmp: [number, number] = [1, 1]

  constructor(readonly index: number, readonly rig: BirdRig, rand: () => number) {
    const p = PERSONALITIES[index % PERSONALITIES.length]
    this.scale = p.scale * (0.97 + rand() * 0.06)
    this.cruise = p.cruise * (0.95 + rand() * 0.1)
    this.maxTurn = p.turn
    this.flapHz = p.flapHz * (0.97 + rand() * 0.06)
    this.depth = p.depth
    this.seed = rand() * 100
    this.phaseAngle = rand() * TAU
    this.speed = this.cruise
  }
}

// scratch
const vA = new THREE.Vector3()
const vB = new THREE.Vector3()
const des = new THREE.Vector3()
const sep = new THREE.Vector3()
const ali = new THREE.Vector3()
const coh = new THREE.Vector3()
const edge = new THREE.Vector3()
const axis = new THREE.Vector3()
const xAxis = new THREE.Vector3()
const yAxis = new THREE.Vector3()
const prevFwd = new THREE.Vector3()
const mat = new THREE.Matrix4()
const qBase = new THREE.Quaternion()
const qPitch = new THREE.Quaternion()
const qRoll = new THREE.Quaternion()
const AX = new THREE.Vector3(1, 0, 0)
const AZ = new THREE.Vector3(0, 0, 1)
const pose: Pose = {
  phase: 0,
  wingPhase: [0, 0],
  wingAmp: [1, 1],
  flap: 0,
  fold: 0,
  tailPitch: 0,
  tailYaw: 0,
  tailSpread: 0,
  headPitch: 0,
  headRoll: 0,
  glow: 0,
  fill: 0.25,
}

const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)
const smooth01 = (t: number) => t * t * (3 - 2 * t)
const clamp = THREE.MathUtils.clamp

export class BirdFlightController {
  readonly agents: BirdAgent[]
  /** every bird's root; owned here so the group and its birds are created together */
  readonly group = new THREE.Group()
  private readonly rand: () => number
  private time = 0
  reduceMotion = false
  /** garden brightness 0..1, drives the self-lit term so birds follow the lighting theme */
  fill = 0.25

  constructor(count: number) {
    this.rand = mulberry(20260)
    this.group.name = 'birds'
    this.agents = Array.from({ length: count }, (_, i) => {
      const a = new BirdAgent(i, new BirdRig(i), this.rand)
      // staggered across the window, each already flying in its own direction
      const dir = PERSONALITIES[i % PERSONALITIES.length].side
      fromNormalized(0.22 + 0.28 * i + this.rand() * 0.08, 0.35 + this.rand() * 0.3, a.depth, RADIUS, a.pos)
      a.fwd.set(dir, 0.04, (this.rand() - 0.5) * 0.12).normalize()
      a.vel.copy(a.fwd).multiplyScalar(a.speed)
      a.flapT = 0.3 + this.rand() * 1.5
      this.group.add(a.rig.root)
      a.rig.root.position.copy(a.pos)
      return a
    })
    // first waypoints need every bird to exist (some aim near a companion)
    this.agents.forEach((a) => {
      this.nextWaypoint(a)
      a.wpT = 2.5 + this.rand() * 2
    })
  }

  // ---- user interaction API (used by the drag controller) ------------------------------------------------------

  /** Nearest bird whose hit sphere the ray passes through, or -1. Only rays that go through the window opening count. */
  pick(ray: THREE.Ray, worldPerPxAtUnit: number, pxRadius: number): number {
    if (!rayThroughOpening(ray)) return -1
    let best = -1
    let bestT = Infinity
    for (const a of this.agents) {
      vA.copy(a.pos).sub(ray.origin)
      const t = vA.dot(ray.direction)
      if (t <= 0 || t >= bestT) continue
      vB.copy(ray.direction).multiplyScalar(t).sub(vA)
      const r = Math.max(0.075 * a.scale, pxRadius * worldPerPxAtUnit * t)
      if (vB.lengthSq() < r * r) {
        best = a.index
        bestT = t
      }
    }
    return best
  }

  setHover(index: number) {
    for (const a of this.agents) a.hovered = a.index === index
  }

  grab(index: number, keyboard = false) {
    const a = this.agents[index]
    if (!a) return
    a.phase = 'selected'
    a.keyboard = keyboard
    a.holdTarget.copy(a.pos)
    a.hovered = false
  }

  holdAt(index: number, target: THREE.Vector3) {
    const a = this.agents[index]
    if (!a || (a.phase !== 'selected' && a.phase !== 'dragged')) return
    a.holdTarget.copy(target)
    clampToGarden(a.holdTarget, RADIUS * a.scale)
  }

  nudge(index: number, dx: number, dy: number, dz: number) {
    const a = this.agents[index]
    if (!a || (a.phase !== 'selected' && a.phase !== 'dragged')) return
    vA.set(dx, dy, dz).add(a.holdTarget)
    this.holdAt(index, vA)
  }

  /**
   * Let go: the bird carries straight on from where it is, in the direction it was facing, then steering,
   * speed and flock behaviour are restored gradually (no teleport, no sudden turn).
   */
  release(index: number) {
    const a = this.agents[index]
    if (!a || (a.phase !== 'selected' && a.phase !== 'dragged')) return
    a.phase = 'flying'
    a.keyboard = false
    a.speed = Math.max(a.vel.dot(a.fwd), a.cruise * 0.5)
    a.steer = 0
    a.takeoff = 0
    a.turnRate = 0
    a.flapOn = true
    a.flapT = 1.6
    this.nextWaypoint(a)
  }

  // ---- simulation --------------------------------------------------------------------------------------------

  update(dt: number) {
    this.time += dt
    for (const a of this.agents) {
      prevFwd.copy(a.fwd)
      const before = a.speed
      if (a.phase === 'flying') this.stepFlying(a, dt)
      else this.stepHeld(a, dt)
      this.animate(a, dt, prevFwd, (a.speed - before) / dt)
    }
  }

  private stepHeld(a: BirdAgent, dt: number) {
    vA.copy(a.pos)
    a.pos.lerp(a.holdTarget, ease(dt, 11))
    vB.copy(a.pos).sub(vA).divideScalar(dt)
    a.vel.lerp(vB, ease(dt, 9))
    a.speed = a.vel.length()
    a.phase = a.speed > (a.phase === 'dragged' ? 0.06 : 0.12) ? 'dragged' : 'selected'
    // turn gently to face the way it is being carried, staying level
    if (a.speed > 0.12) {
      vA.copy(a.vel)
      vA.y *= 0.25
      vA.normalize()
      a.fwd.lerp(vA, ease(dt, 4)).normalize()
    }
  }

  private stepFlying(a: BirdAgent, dt: number) {
    a.wpT -= dt
    a.takeoff = Math.min(1, a.takeoff + dt / 1.2)
    a.steer = Math.min(1, a.steer + dt / 2)
    const calm = this.reduceMotion ? 0.4 : 1

    if (a.wpT <= 0 || a.pos.distanceToSquared(a.waypoint) < 0.42 * 0.42) this.nextWaypoint(a)

    // desired direction: toward the waypoint, with a lazy sideways weave for gentle lateral movement
    des.copy(a.waypoint).sub(a.pos).normalize()
    xAxis.set(-a.fwd.z, 0, a.fwd.x).normalize()
    des.addScaledVector(xAxis, 0.16 * Math.sin(this.time * 0.8 + a.seed))
    des.y += 0.1 * Math.sin(this.time * 0.55 + a.seed * 1.3)
    // each bird keeps to its own distance band so the three read at different depths: a gentle pull toward the
    // centre of the band that grows with the offset (turns at the window's edges swing a little way out of it)
    fromNormalized(0.5, 0.5, a.depth, RADIUS, vA)
    des.z -= clamp((a.pos.z - vA.z) * 1.3, -1, 1)

    // loose flocking: always keep apart, drift together only when far, and soften differing headings
    sep.set(0, 0, 0)
    ali.set(0, 0, 0)
    coh.set(0, 0, 0)
    let n = 0
    const sr = SEPARATION * a.scale * 1.3
    for (const o of this.agents) {
      if (o === a || o.phase !== 'flying') continue
      vA.copy(a.pos).sub(o.pos)
      const d = vA.length()
      if (d < sr && d > 1e-5) {
        vA.z *= 0.4 // part company sideways or up and down, not in depth
        sep.addScaledVector(vA, (4 * Math.pow(1 - d / sr, 2)) / d)
      }
      if (d < NEIGHBOUR) {
        ali.add(o.fwd)
        coh.add(o.pos)
        n++
      }
    }
    if (n > 0) {
      ali.divideScalar(n).multiplyScalar(0.22)
      coh.divideScalar(n).sub(a.pos)
      coh.z = 0 // companions are at other depths on purpose; only draw together across the window
      const far = coh.length()
      coh.multiplyScalar(far > 0.7 ? 0.18 : 0)
    }
    des.add(sep).add(ali).add(coh)
    des.addScaledVector(boundaryAccel(a.pos, RADIUS * a.scale, 0.5, 1, edge), 1.7)
    des.normalize()

    // turn toward it at a limited, smoothly changing rate
    const cos = clamp(a.fwd.dot(des), -1, 1)
    const angle = Math.acos(cos)
    const gain = (0.25 + 0.75 * smooth01(a.steer)) * calm
    const wanted = Math.min(angle * 2.2, a.maxTurn * gain)
    a.turnRate += (wanted - a.turnRate) * ease(dt, 5)
    if (angle > 1e-4) {
      // rotate about the axis perpendicular to both (a true turn: it also works when the target is straight behind)
      axis.crossVectors(a.fwd, des)
      if (axis.lengthSq() < 1e-6) axis.copy(UP).multiplyScalar(Math.sin(a.seed) > 0 ? 1 : -1)
      a.fwd.applyAxisAngle(axis.normalize(), Math.min(angle, a.turnRate * dt)).normalize()
    }
    // never climb or dive steeply: a bird flies along a gentle line, it does not stand on its tail
    if (Math.abs(a.fwd.y) > MAX_CLIMB) {
      const h = Math.hypot(a.fwd.x, a.fwd.z) || 1
      const k = Math.sqrt(1 - MAX_CLIMB * MAX_CLIMB) / h
      a.fwd.set(a.fwd.x * k, Math.sign(a.fwd.y) * MAX_CLIMB, a.fwd.z * k)
    }

    // speed eases around the cruise value: slower in tight turns and climbs, a little faster in a dive
    const turnLoad = Math.min(1, a.turnRate / a.maxTurn)
    const target = a.cruise * calm * (1 + 0.1 * Math.sin(this.time * 0.37 + a.seed)) * (1 - 0.35 * turnLoad) * (1 - 0.45 * Math.max(0, a.fwd.y)) * (1 - 0.3 * a.fwd.y * Math.min(0, a.fwd.y))
    a.speed += (target * (0.55 + 0.45 * smooth01(a.takeoff)) - a.speed) * ease(dt, 0.9)

    a.vel.copy(a.fwd).multiplyScalar(a.speed)
    vB.copy(a.pos)
    a.pos.addScaledVector(a.vel, dt)
    if (clampToGarden(a.pos, RADIUS * a.scale)) {
      // grazed the edge of the region: choose a new waypoint further in; the turn limit curves it round
      this.nextWaypoint(a)
    }

    // flap in bursts with short glides; always flap when climbing or turning hard
    a.flapT -= dt
    if (a.flapT <= 0) {
      a.flapOn = !a.flapOn
      a.flapT = a.flapOn ? 1.4 + this.rand() * 1.6 : 0.25 + this.rand() * 0.35
    }
  }

  /** Next point to fly to: ahead of the bird, in its own depth band, sometimes near a companion. */
  private nextWaypoint(a: BirdAgent) {
    let best = -2
    let bestScore = -Infinity
    const others = this.agents.filter((o) => o !== a)
    for (let k = 0; k < 7; k++) {
      const nearOther = others.length > 0 && this.rand() < 0.35
      if (nearOther) {
        // companion's current position, offset: occasionally birds fly close together
        const o = others[Math.floor(this.rand() * others.length)]
        vB.copy(o.pos).add(vA.set((this.rand() - 0.5) * 0.7, (this.rand() - 0.5) * 0.3, (this.rand() - 0.5) * 0.4))
        vB.z = fromNormalized(0.5, 0.5, a.depth + (this.rand() - 0.5) * 0.12, RADIUS, vA).z
        clampToGarden(vB, RADIUS)
      } else {
        fromNormalized(0.08 + this.rand() * 0.84, 0.2 + this.rand() * 0.65, a.depth + (this.rand() - 0.5) * 0.16, RADIUS, vB)
      }
      vA.copy(vB).sub(a.pos)
      const dist = vA.length()
      if (dist < 0.45) continue
      // prefer points ahead (no reversals) and well away from where it is now
      const ahead = vA.divideScalar(dist).dot(a.fwd)
      const score = ahead * 2 + Math.min(dist, 1.4) * 0.6 + this.rand() * 0.4
      if (ahead > 0.1 && score > bestScore) {
        bestScore = score
        best = k
        a.waypoint.copy(vB)
      }
    }
    if (best < 0) {
      // nothing ahead: head for the middle of its band, which turns it around in a wide arc
      fromNormalized(0.5, 0.5, a.depth, RADIUS, a.waypoint)
    }
    a.wpT = 4 + this.rand() * 4
  }

  // ---- pose and orientation ----------------------------------------------------------------------------------

  private animate(a: BirdAgent, dt: number, oldFwd: THREE.Vector3, accelAlong: number) {
    const held = a.phase !== 'flying'
    const calm = this.reduceMotion ? 0.5 : 1
    const turning = Math.abs(a.bank) > 0.35 || a.fwd.y > 0.1
    const gliding = !held && !a.flapOn && !turning && a.takeoff >= 1

    const tFlap = (held ? 0.32 : gliding ? 0 : 1) * calm
    const tFold = held ? 0.12 : 0
    const tFreq = held ? 4.2 : a.flapHz * Math.sqrt(a.speed / a.cruise) * (this.reduceMotion ? 0.7 : 1)
    const tGlow = a.keyboard ? 0.34 : held ? 0.3 : a.hovered ? 0.14 : 0
    a.flap += (tFlap - a.flap) * ease(dt, 6)
    a.fold += (tFold - a.fold) * ease(dt, 4)
    a.freq += (tFreq - a.freq) * ease(dt, 4)
    a.glow += (tGlow - a.glow) * ease(dt, 8)
    a.phaseAngle = (a.phaseAngle + TAU * a.freq * dt) % (TAU * 1000)

    // the two wings drift slightly out of step and differ a little in strength
    const t = this.time
    a.wingPhase[0] = 0.12 * Math.sin(t * 0.9 + a.seed)
    a.wingPhase[1] = 0.12 * Math.sin(t * 0.73 + a.seed * 1.7 + 1)
    a.wingAmp[0] = 1 + 0.06 * Math.sin(t * 1.3 + a.seed) - a.bank * 0.2 // the outer wing of a turn works harder
    a.wingAmp[1] = 1 + 0.06 * Math.sin(t * 1.1 + a.seed + 2) + a.bank * 0.2

    // banking: into the turn, in proportion to how fast the heading is changing (positive yaw = turning left)
    vA.crossVectors(oldFwd, a.fwd)
    const yawRate = dt > 0 ? vA.y / dt : 0
    const bankTarget = held ? clamp(-a.vel.dot(xAxis.crossVectors(UP, a.fwd).normalize()) * 0.9, -0.4, 0.4) : clamp(-yawRate * 0.45, -0.6, 0.6)
    a.bank += (bankTarget - a.bank) * ease(dt, 4)

    // a touch of nose-up when braking or flapping hard, nose-down when speeding up
    const pitchTarget = clamp(-accelAlong * 0.35, -0.12, 0.12) + 0.06 * a.flap + 0.08 * Math.abs(a.bank)
    a.pitchExtra += (pitchTarget - a.pitchExtra) * ease(dt, 3)

    xAxis.crossVectors(UP, a.fwd)
    if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0)
    xAxis.normalize()
    yAxis.crossVectors(a.fwd, xAxis)
    mat.makeBasis(xAxis, yAxis, a.fwd)
    qBase.setFromRotationMatrix(mat)
    qPitch.setFromAxisAngle(AX, -a.pitchExtra) // negative = nose up
    qRoll.setFromAxisAngle(AZ, a.bank)
    const r = a.rig
    r.root.position.copy(a.pos)
    r.root.quaternion.copy(qBase).multiply(qPitch).multiply(qRoll)
    r.model.scale.setScalar(a.scale * (1 + 0.05 * a.glow))

    pose.phase = a.phaseAngle
    pose.wingPhase = a.wingPhase
    pose.wingAmp = a.wingAmp
    pose.flap = a.flap
    pose.fold = a.fold
    pose.tailPitch = -0.25 * a.fwd.y - 0.35 * a.pitchExtra
    pose.tailYaw = -0.35 * a.bank
    pose.tailSpread = 0.08 + 0.3 * Math.abs(a.bank)
    pose.headPitch = a.pitchExtra * 0.7 // keeps the gaze level while the body pitches
    pose.headRoll = -a.bank * 0.65 // and the head upright while the body banks
    pose.glow = a.glow
    pose.fill = this.fill
    r.pose(pose)
  }

  dispose() {
    this.agents.forEach((a) => a.rig.dispose())
  }
}
