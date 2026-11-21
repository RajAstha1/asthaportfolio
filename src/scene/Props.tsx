import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { MODEL, instance, part, rng, useModel } from './models'
import { Notebook } from './Notebook'
import { Laptop } from './Laptop'
import { lighting } from './lightingState'
import { LAMP, getLamp, lampIntensity, toggleLamp } from '../lighting/lamp'
import { arrange, bake, extractBranches, type Branch } from './bouquet'

/**
 * Tea surface, in the cup's local (unscaled) space. Measured from the tea_set_01 cup mesh:
 * inner floor ~y 0.020, rim y 0.0697, inner wall radius ~0.0485 at y 0.0525.
 * Level sits ~65% up the usable depth; radius is inset slightly so it never touches the ceramic.
 */
const TEA_Y = 0.0525
const TEA_R = 0.0472

function makeTeaTextures() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  // warm reddish centre -> darker amber edge
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  grad.addColorStop(0, '#8a3f17')
  grad.addColorStop(0.55, '#6b2c0e')
  grad.addColorStop(0.9, '#3d1807')
  grad.addColorStop(1, '#2a1005')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace

  // very gentle ripple normal map (low-frequency sines)
  const n = document.createElement('canvas')
  n.width = n.height = 128
  const ng = n.getContext('2d')!
  const img = ng.createImageData(128, 128)
  const h = (x: number, y: number) =>
    Math.sin(x * 0.11 + 1.3) * Math.cos(y * 0.09) * 0.6 + Math.sin((x + y) * 0.06 + 0.7) * 0.4
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const dx = h(x + 1, y) - h(x - 1, y)
      const dy = h(x, y + 1) - h(x, y - 1)
      const k = 0.35
      const i = (y * 128 + x) * 4
      img.data[i] = 128 + dx * k * 127
      img.data[i + 1] = 128 + dy * k * 127
      img.data[i + 2] = 255
      img.data[i + 3] = 255
    }
  ng.putImageData(img, 0, 0)
  const normal = new THREE.CanvasTexture(n)
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping
  return { map, normal }
}

/** Freshly poured black tea: a calm, glossy surface following the cup's inner bowl. */
function Tea() {
  const { map, normal } = useMemo(makeTeaTextures, [])
  const geo = useMemo(() => {
    // Disc with a faint meniscus: the rim of the surface curls up a hair where it meets the wall.
    const rings = 24
    const segs = 64
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    pos.push(0, 0, 0)
    uv.push(0.5, 0.5)
    for (let r = 1; r <= rings; r++) {
      const t = r / rings
      const lift = Math.pow(Math.max(0, (t - 0.9) / 0.1), 2) * 0.0009
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2
        const x = Math.cos(a) * t * TEA_R
        const z = Math.sin(a) * t * TEA_R
        pos.push(x, lift, z)
        uv.push(0.5 + Math.cos(a) * t * 0.5, 0.5 - Math.sin(a) * t * 0.5)
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s)
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * segs
      const a1 = 1 + r * segs
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs
        idx.push(a0 + s, a0 + s1, a1 + s)
        idx.push(a0 + s1, a1 + s1, a1 + s)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [])
  const mat = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame(({ clock }) => {
    // barely-there drift of the ripple pattern
    const t = clock.elapsedTime
    normal.offset.set(Math.sin(t * 0.18) * 0.01, t * 0.003)
  })
  return (
    <mesh geometry={geo} position={[0, TEA_Y, 0]} renderOrder={1}>
      <meshPhysicalMaterial
        ref={mat}
        map={map}
        color="#ffffff"
        roughness={0.05}
        metalness={0}
        ior={1.333}
        clearcoat={1}
        clearcoatRoughness={0.03}
        normalMap={normal}
        normalScale={new THREE.Vector2(0.08, 0.08)}
        envMapIntensity={1.1}
        specularIntensity={1}
      />
    </mesh>
  )
}

/** Ceramic cup with a handle (tea_set_01), scaled up to mug size, holding fresh tea. */
function Mug() {
  const tea = useModel(MODEL.tea)
  const obj = useMemo(() => part(tea, 'tea_set_01_cup_small_01'), [tea])
  return (
    <group position={[0.04, 0, 0.27]} rotation={[0, 1.15, 0]} scale={1.45}>
      <primitive object={obj} />
      <Tea />
    </group>
  )
}

function PencilCup() {
  const st = useModel(MODEL.stationery)
  const { cup, pencils } = useMemo(() => {
    const cup = part(st, 'stationery_supplies_pencilcup')
    const names = ['pencil_new_a', 'pencil_new_b', 'pen_blue', 'pencil_used', 'pen_red', 'pen_fancy']
    const rand = rng(21)
    const pencils = names.map((n, i) => {
      const p = part(st, `stationery_supplies_${n}`)
      const holder = new THREE.Group()
      holder.add(p)
      p.rotation.z = Math.PI / 2 // lie along y instead of x
      p.position.y = 0.0
      const a = (i / names.length) * Math.PI * 2
      holder.position.set(Math.cos(a) * 0.012, 0.045, Math.sin(a) * 0.012)
      holder.rotation.set(Math.sin(a) * (0.16 + rand() * 0.2), 0, -Math.cos(a) * (0.16 + rand() * 0.2))
      return holder
    })
    return { cup, pencils }
  }, [st])
  return (
    <group position={[0.2, 0.037, -0.3]} scale={1.15}>
      <primitive object={cup} />
      {pencils.map((p, i) => (
        <primitive key={i} object={p} />
      ))}
    </group>
  )
}

function RestingPencil() {
  const st = useModel(MODEL.stationery)
  const obj = useMemo(() => part(st, 'stationery_supplies_pencil_new_b'), [st])
  return <primitive object={obj} position={[0.42, 0.0185, 0.3]} rotation={[0, -0.55, 0]} />
}

/** Vase of wildflowers: ceramic vase plus real flower clumps (ursinia, celandine) set into its mouth. */
function Flowers() {
  const vase = useModel(MODEL.vase)
  const ursinia = useModel(MODEL.ursinia)
  const celandine = useModel(MODEL.celandine)
  const group = useMemo(() => {
    const g = new THREE.Group()
    const v = instance(vase)
    g.add(v)
    // Each source model is split into stem/flower/leaf branches and re-arranged (see bouquet.ts).
    const pool: Branch[] = []
    const mats: Record<string, THREE.Material> = {}
    const take = (model: THREE.Object3D, prefix: string, letters: string[]) =>
      letters.forEach((l) => {
        const name = `${prefix}_${l}_LOD0`
        const mesh = model.getObjectByName(name) as THREE.Mesh | undefined
        if (!mesh) return
        mats[prefix] = mesh.material as THREE.Material
        pool.push(...extractBranches(prefix, mesh))
      })
    take(ursinia, 'flower_ursinia', ['a', 'b', 'c', 'd', 'e'])
    take(celandine, 'celandine_01', ['a', 'b', 'c', 'd', 'e'])
    const placed = arrange(pool)
    bake(placed, mats).forEach((m) => g.add(m))
    return g
  }, [vase, ursinia, celandine])
  return <primitive object={group} position={[-0.02, 0, -0.34]} scale={0.8} />
}

/** Midpoint, length and orientation of a rod running from point `a` to point `b`. */
function rodBetween(a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a)
  const len = dir.length()
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return { pos: a.clone().add(b).multiplyScalar(0.5), len, quat }
}

// Joint positions in the lamp's local frame (x across, y up, z toward the viewer). The arm is two
// linkages: P0 -> P1 leans back, P1 -> P2 reaches forward over the desk, and the shade hangs from P2.
const LP0 = new THREE.Vector3(0, 0.065, 0)
const LP1 = new THREE.Vector3(0, 0.33, -0.07)
const LP2 = new THREE.Vector3(0, 0.5, 0.13)
/**
 * Direction the shade opening (and so the light) points. The head is tipped about 16 degrees further down
 * and slightly toward the shelf than it used to be: the old aim put the centre of the pool past the desk's
 * front edge (z 0.59 against 0.50), and the basket and shelf foot lay outside the cone. The rods keep >= 1 cm
 * of clearance from the shade at this angle.
 */
const LAMP_DIR = new THREE.Vector3(-0.06, -0.93, 0.36).normalize()
const SHADE_LEN = 0.095
const ROD_GAP = 0.017
/** Lamp placement on the desk (unchanged). */
const LAMP_POS = new THREE.Vector3(-0.31, 0, 0.12)
const LAMP_YAW = 0.35
/** World point the desk-bounce light faces: the lower shelves and the basket beside the lamp. */
const SHELF_AIM = new THREE.Vector3(-0.66, 0.34, -0.12)

const toLampLocal = (w: THREE.Vector3) => w.clone().sub(LAMP_POS).applyAxisAngle(new THREE.Vector3(0, 1, 0), -LAMP_YAW)

/**
 * Articulated desk lamp built from primitives: weighted base, two twin-rod linkages with pivot joints, and a
 * shade whose axis is the spotlight axis, so the pool of light follows the shade.
 *
 * Light, all children of the lamp so they move with it:
 * - the bulb spotlight, inside the shade on its axis; its cone (LAMP.angle) is narrower than the shade's
 *   opening, so no light leaves through the metal;
 * - a soft, shadowless fill rising from the lit desk pool toward the shelf. The shelf sits behind the shade,
 *   where the beam cannot reach, and a real lamp lights it this way: by light bounced off the desk.
 * Click the lamp (or use the Lighting Studio) to switch it; the level eases over LAMP.fadeSeconds.
 */
function Lamp() {
  const m = useMemo(() => {
    const metal = new THREE.MeshStandardMaterial({ color: '#8f7448', metalness: 0.85, roughness: 0.42, envMapIntensity: 1.1 })
    // lathe faces point inward, so the outer skin is the back side and the lining the front side
    const shadeMetal = new THREE.MeshStandardMaterial({ color: '#8f7448', metalness: 0.85, roughness: 0.42, envMapIntensity: 1.1, side: THREE.BackSide })
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2620', metalness: 0.6, roughness: 0.5, envMapIntensity: 0.8 })
    const inner = new THREE.MeshStandardMaterial({ color: '#d9c9a6', roughness: 0.7, side: THREE.FrontSide, emissive: '#c9894a', emissiveIntensity: 0.18 })
    // frosted bulb: a dim glass globe when off, glowing when on (driven every frame)
    const bulb = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.35, metalness: 0, emissive: '#ffe4b5', emissiveIntensity: 0 })
    const profile = [
      [0.0, 0.0], [0.013, 0.0], [0.019, -0.012], [0.033, -0.035], [0.05, -0.065], [0.066, -SHADE_LEN],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const shade = new THREE.LatheGeometry(profile, 40)
    const segs = [rodBetween(LP0, LP1), rodBetween(LP1, LP2)]
    return { metal, shadeMetal, dark, inner, bulb, shade, segs }
  }, [])

  const spot = useRef<THREE.SpotLight>(null)
  const fill = useRef<THREE.SpotLight>(null)
  const g = useMemo(() => {
    // light starts inside the shade, on its axis, and aims at the desk along the same axis
    const bulbPos = LP2.clone().addScaledVector(LAMP_DIR, 0.05)
    const pool = bulbPos.clone().addScaledVector(LAMP_DIR, bulbPos.y / -LAMP_DIR.y)
    const fillPos = pool.clone().add(new THREE.Vector3(0, 0.025, 0))
    return {
      bulbPos,
      target: new THREE.Object3D(),
      fillPos,
      fillTarget: new THREE.Object3D(),
      aim: pool,
      fillAim: toLampLocal(SHELF_AIM),
      shadeQuat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), LAMP_DIR),
    }
  }, [])
  const state = useMemo(() => ({ level: getLamp().on ? 1 : 0 }), [])
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useFrame((_, dt) => {
    const l = spot.current
    const f = fill.current
    if (!l || !f) return
    const lamp = getLamp()
    // ease the on/off level; a smoothstep on top makes the ramp start and end softly (no flash)
    const step = reduce ? 1 : Math.min(dt, 0.1) / LAMP.fadeSeconds
    state.level = THREE.MathUtils.clamp(state.level + (lamp.on ? step : -step), 0, 1)
    const on = state.level * state.level * (3 - 2 * state.level)
    const c = lighting.current
    const intensity = lampIntensity(lamp.brightness) * c.lampGain * on
    l.color.copy(c.lampColor)
    l.intensity = intensity
    l.visible = on > 0.001
    // bounced light picks up the desk's warm wood colour
    f.color.copy(c.lampColor).multiply(DESK_TINT)
    f.intensity = intensity * LAMP.bounce
    f.visible = l.visible
    const glow = on * (0.55 + 0.45 * lamp.brightness)
    m.bulb.emissiveIntensity = 1.6 * glow
    m.bulb.emissive.copy(c.lampColor).lerp(WHITE, 0.45)
    m.inner.emissiveIntensity = 0.04 + 0.3 * glow
  })

  const joint = (p: THREE.Vector3) => (
    <mesh position={p} rotation={[0, 0, Math.PI / 2]} material={m.dark} castShadow>
      <cylinderGeometry args={[0.013, 0.013, ROD_GAP * 2 + 0.014, 20]} />
    </mesh>
  )

  return (
    // Stands on the desk in front of the bookshelf: its front face is at z = -0.038, and the lamp's
    // rearmost point (base edge, local z -0.082) is at z ~ +0.04, leaving a ~8 cm gap; x keeps it clear of the basket.
    <group
      position={LAMP_POS}
      rotation={[0, LAMP_YAW, 0]}
      onClick={(e) => {
        e.stopPropagation()
        toggleLamp()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      {/* weighted base and pivot housing */}
      <mesh position={[0, 0.011, 0]} material={m.dark} castShadow receiveShadow>
        <cylinderGeometry args={[0.078, 0.082, 0.022, 40]} />
      </mesh>
      <mesh position={[0, 0.03, 0]} material={m.metal} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 0.016, 40]} />
      </mesh>
      <mesh position={[0, 0.047, 0]} material={m.metal} castShadow>
        <cylinderGeometry args={[0.017, 0.02, 0.03, 20]} />
      </mesh>

      {/* twin-rod linkages */}
      {m.segs.map((seg, i) =>
        [-1, 1].map((side) => (
          <mesh key={`${i}${side}`} position={[side * ROD_GAP, seg.pos.y, seg.pos.z]} quaternion={seg.quat} material={m.metal} castShadow>
            <cylinderGeometry args={[0.0042, 0.0042, seg.len, 12]} />
          </mesh>
        )),
      )}
      {joint(LP0)}
      {joint(LP1)}
      {joint(LP2)}

      {/* shade: top sits on the end joint, opening points along LAMP_DIR */}
      <group position={LP2} quaternion={g.shadeQuat}>
        <mesh material={m.shadeMetal} geometry={m.shade} />
        <mesh material={m.inner} geometry={m.shade} scale={0.97} />
        <mesh position={[0, -0.05, 0]} material={m.bulb}>
          <sphereGeometry args={[0.014, 16, 16]} />
        </mesh>
      </group>

      <spotLight
        ref={spot}
        position={g.bulbPos}
        target={g.target}
        angle={LAMP.angle}
        penumbra={LAMP.penumbra}
        distance={LAMP.distance}
        decay={2}
        intensity={0}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.01}
        shadow-radius={4}
        shadow-camera-near={0.02}
        shadow-camera-far={LAMP.distance}
      />
      <primitive object={g.target} position={g.aim} />
      <spotLight ref={fill} position={g.fillPos} target={g.fillTarget} angle={1.2} penumbra={1} distance={1.8} decay={2} intensity={0} />
      <primitive object={g.fillTarget} position={g.fillAim} />
    </group>
  )
}

const DESK_TINT = new THREE.Color('#e6c9a8')
const WHITE = new THREE.Color('#ffffff')

function Basket() {
  const basket = useModel(MODEL.basket)
  const apple = useModel(MODEL.apple)
  const group = useMemo(() => {
    const g = new THREE.Group()
    g.add(instance(basket))
    const rand = rng(9)
    for (let i = 0; i < 9; i++) {
      const a = instance(apple, { ownMaterials: true })
      const r = Math.sqrt(rand()) * 0.1
      const th = rand() * Math.PI * 2
      a.position.set(Math.cos(th) * r, 0.05 + (i > 5 ? 0.06 : 0) + rand() * 0.015, Math.sin(th) * r * 0.75)
      a.rotation.set(rand() * 0.6, rand() * 6.28, rand() * 0.6)
      g.add(a)
    }
    return g
  }, [basket, apple])
  return <primitive object={group} position={[-0.62, 0, 0.22]} rotation={[0, 0.5, 0]} scale={1.15} />
}

/** Small glass jar candle with a flickering flame light. */
function Candle({ position, seed }: { position: [number, number, number]; seed: number }) {
  const light = useRef<THREE.PointLight>(null)
  const flame = useRef<THREE.Mesh>(null)
  const profile = useMemo(() => [new THREE.Vector2(0, 0), new THREE.Vector2(0.034, 0), new THREE.Vector2(0.038, 0.004), new THREE.Vector2(0.038, 0.08), new THREE.Vector2(0.036, 0.084)], [])
  useFrame((s) => {
    const t = s.clock.elapsedTime + seed
    const f = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1)
    if (light.current) {
      light.current.intensity = lighting.current.candleIntensity * f
      light.current.color.copy(lighting.current.candleColor)
    }
    if (flame.current) flame.current.scale.set(1, 0.9 + 0.25 * f, 1)
  })
  return (
    <group position={position}>
      <mesh castShadow>
        <latheGeometry args={[profile, 32]} />
        <meshPhysicalMaterial color="#e9dcc0" roughness={0.05} transparent opacity={0.32} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.034, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.06, 24]} />
        <meshStandardMaterial color="#f6ead0" roughness={0.6} />
      </mesh>
      <mesh ref={flame} position={[0, 0.082, 0]}>
        <sphereGeometry args={[0.0075, 12, 12]} />
        <meshBasicMaterial color="#e3b070" />
      </mesh>
      <pointLight ref={light} position={[0, 0.09, 0]} color="#f2a85c" distance={0.9} decay={2} intensity={0.17} />
    </group>
  )
}

/** A short stack of books lying flat, with round spectacles on top. */
function BookStack() {
  const books = useModel(MODEL.books)
  const glasses = useModel(MODEL.glasses)
  const group = useMemo(() => {
    const g = new THREE.Group()
    const rand = rng(33)
    let y = 0
    const picks = [12, 14, 16, 3, 5]
    picks.forEach((idx, i) => {
      const src = books.children[idx % books.children.length]
      const b = instance(src, { ownMaterials: true })
      // book model stands on its tail with the spine up; lay it on its back
      const holder = new THREE.Group()
      holder.add(b)
      b.rotation.z = -Math.PI / 2
      const box = new THREE.Box3().setFromObject(holder)
      holder.position.set((rand() - 0.5) * 0.02, y - box.min.y, (rand() - 0.5) * 0.02)
      holder.rotation.y = (rand() - 0.5) * 0.4
      b.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) (m.material as THREE.MeshStandardMaterial).color.setHSL(0.04 + 0.1 * rand(), 0.4, 0.45 + 0.1 * rand())
      })
      g.add(holder)
      y += box.max.y - box.min.y
      void i
    })
    const gl = instance(glasses)
    gl.position.set(0.02, y + 0.012, 0.0)
    gl.rotation.y = 0.7
    g.add(gl)
    return g
  }, [books, glasses])
  return <primitive object={group} position={[1.02, 0, 0.12]} rotation={[0, -0.2, 0]} scale={1.0} />
}

export function Props() {
  return (
    <>
      <Laptop />
      <Mug />
      <Notebook position={[0.36, 0.0, 0.3]} rotationY={-0.12} />
      <RestingPencil />
      <PencilCup />
      <Flowers />
      <Lamp />
      <Basket />
      <Candle position={[0.84, 0, -0.02]} seed={0} />
      <Candle position={[0.72, 0, -0.38]} seed={2.3} />
      <BookStack />
    </>
  )
}
