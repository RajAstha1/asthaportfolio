import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FLOOR_Y, FRAME_BAR, GLASS_Z, WALL_Z, WINDOW } from './layout'
import { MODEL, instance, rng, useModel } from './models'
import { lighting, stepLighting } from './lightingState'

const ROOM = { x0: -1.9, x1: 1.6, y1: 1.45, z1: 2.4 }

function usePbr(name: string, repeat: [number, number], tint?: string, opts: { noDiffuse?: boolean; normalScale?: number } = {}) {
  const [diff, nor, rough] = useLoader(THREE.TextureLoader, [`/tex/${name}_diff.jpg`, `/tex/${name}_nor.jpg`, `/tex/${name}_rough.jpg`])
  return useMemo(() => {
    for (const t of [diff, nor, rough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(...repeat)
      t.anisotropy = 8
    }
    diff.colorSpace = THREE.SRGBColorSpace
    nor.colorSpace = THREE.NoColorSpace
    rough.colorSpace = THREE.NoColorSpace
    return new THREE.MeshStandardMaterial({
      map: opts.noDiffuse ? null : diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(opts.normalScale ?? 1, opts.normalScale ?? 1),
      roughnessMap: rough,
      roughness: 1,
      color: tint ?? '#ffffff',
    })
  }, [diff, nor, rough, repeat, tint, opts.noDiffuse, opts.normalScale])
}

/** Garden photograph (HDRI) as the view through the window, plus soft interior image-based lighting. */
function Environment() {
  const { gl, scene } = useThree()
  const garden = useLoader(HDRLoader, '/env/garden.hdr')
  useEffect(() => {
    garden.mapping = THREE.EquirectangularReflectionMapping
    scene.background = garden
    const dbg = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('bgrot')) : NaN
    scene.backgroundRotation.set(0, Number.isFinite(dbg) ? dbg : 0.8, 0)
    const pm = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    scene.environment = pm.fromScene(room, 0.04).texture
    room.dispose()
    pm.dispose()
    return () => {
      scene.background = null
      scene.environment = null
    }
  }, [garden, gl, scene])
  return null
}

function Lights() {
  const gl = useThree((t) => t.gl)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const sun = useMemo(() => {
    const l = new THREE.DirectionalLight('#f3d8b2', 3.0)
    l.position.set(2.3, 2.5, -3.3)
    l.target.position.set(0, 0, 0)
    l.castShadow = true
    l.shadow.mapSize.set(2048, 2048)
    const c = l.shadow.camera
    c.left = -2.4
    c.right = 2.4
    c.top = 2.4
    c.bottom = -2.4
    c.near = 0.5
    c.far = 9
    l.shadow.bias = -0.0003
    l.shadow.normalBias = 0.02
    l.shadow.radius = 7
    return l
  }, [])
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  // The single place the lighting theme is applied: ease shared state, then push it into the lights and renderer.
  useFrame(({ scene }, dt) => {
    stepLighting(dt, reduce)
    const c = lighting.current
    gl.toneMappingExposure = c.exposure
    sun.color.copy(c.keyColor)
    sun.intensity = c.keyIntensity
    sun.shadow.radius = c.shadowSoftness
    if (hemi.current) {
      hemi.current.color.copy(c.skyColor)
      hemi.current.groundColor.copy(c.shadowTint)
      hemi.current.intensity = c.ambientIntensity
    }
    scene.environmentIntensity = c.environmentIntensity
    scene.backgroundIntensity = c.backgroundIntensity
  })
  return (
    <>
      <primitive object={sun} />
      <primitive object={sun.target} />
      <hemisphereLight ref={hemi} args={['#e6dccb', '#4a3524', 0.22]} />
    </>
  )
}

function Box({ p, s, m, shadow = true }: { p: [number, number, number]; s: [number, number, number]; m: THREE.Material; shadow?: boolean }) {
  return (
    <mesh position={p} material={m} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  )
}

function Shell() {
  const glass = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame(() => {
    if (!glass.current) return
    glass.current.color.copy(lighting.current.backgroundTint)
    glass.current.opacity = lighting.current.backgroundTintOpacity
  })
  const plaster = usePbr('white_plaster_rough_01', [3, 2], '#b3a994', { noDiffuse: true, normalScale: 0.5 })
  const trim = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c2b8a2', roughness: 0.7 }), [])
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f2b1b', roughness: 0.85 }), [])
  const { x0, x1, y1, z1 } = ROOM
  const t = 0.2
  const zb = WALL_Z - t / 2
  const W = WINDOW
  const ww = W.x1 - W.x0
  const wh = W.y1 - W.y0
  const fw = FRAME_BAR
  const frameZ = GLASS_Z
  return (
    <group>
      {/* back wall, with a real opening for the window */}
      <Box p={[(x0 + W.x0) / 2, (FLOOR_Y + y1) / 2, zb]} s={[W.x0 - x0, y1 - FLOOR_Y, t]} m={plaster} />
      <Box p={[(W.x1 + x1) / 2, (FLOOR_Y + y1) / 2, zb]} s={[x1 - W.x1, y1 - FLOOR_Y, t]} m={plaster} />
      <Box p={[(W.x0 + W.x1) / 2, (FLOOR_Y + W.y0) / 2, zb]} s={[ww, W.y0 - FLOOR_Y, t]} m={plaster} />
      <Box p={[(W.x0 + W.x1) / 2, (W.y1 + y1) / 2, zb]} s={[ww, y1 - W.y1, t]} m={plaster} />
      {/* side walls, ceiling, floor */}
      <Box p={[x0 - 0.1, (FLOOR_Y + y1) / 2, (WALL_Z + z1) / 2]} s={[0.2, y1 - FLOOR_Y, z1 - WALL_Z]} m={plaster} />
      <Box p={[x1 + 0.1, (FLOOR_Y + y1) / 2, (WALL_Z + z1) / 2]} s={[0.2, y1 - FLOOR_Y, z1 - WALL_Z]} m={plaster} />
      <Box p={[(x0 + x1) / 2, y1 + 0.1, (WALL_Z + z1) / 2]} s={[x1 - x0 + 0.4, 0.2, z1 - WALL_Z]} m={plaster} />
      <Box p={[(x0 + x1) / 2, FLOOR_Y - 0.1, (WALL_Z + z1) / 2]} s={[x1 - x0 + 0.4, 0.2, z1 - WALL_Z]} m={floor} />

      {/* window: frame, mullions and a deep sill */}
      <Box p={[(W.x0 + W.x1) / 2, W.y0 + fw / 2, frameZ]} s={[ww, fw, 0.07]} m={trim} />
      <Box p={[(W.x0 + W.x1) / 2, W.y1 - fw / 2, frameZ]} s={[ww, fw, 0.07]} m={trim} />
      <Box p={[W.x0 + fw / 2, (W.y0 + W.y1) / 2, frameZ]} s={[fw, wh, 0.07]} m={trim} />
      <Box p={[W.x1 - fw / 2, (W.y0 + W.y1) / 2, frameZ]} s={[fw, wh, 0.07]} m={trim} />
      <Box p={[(W.x0 + W.x1) / 2 - 0.1, (W.y0 + W.y1) / 2, frameZ]} s={[0.035, wh, 0.05]} m={trim} />
      <Box p={[(W.x0 + W.x1) / 2, W.y0 + wh * 0.62, frameZ]} s={[ww, 0.03, 0.05]} m={trim} />
      <Box p={[(W.x0 + W.x1) / 2, W.y0 - 0.012, WALL_Z + 0.07]} s={[ww + 0.16, 0.035, 0.34]} m={trim} />
      {/* faint glass so the panes catch a little sky reflection */}
      <mesh position={[(W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, frameZ]}>
        <planeGeometry args={[ww - fw * 2, wh - fw * 2]} />
        <meshPhysicalMaterial ref={glass} transparent opacity={0.06} roughness={0} metalness={0} color="#ffffff" depthWrite={false} />
      </mesh>
    </group>
  )
}

function Desk() {
  const wood = usePbr('wood', [1.4, 1.4], '#b08c68')
  const t = 0.045
  return (
    <group>
      {/* right part runs to the window wall, left part sits in front of the bookshelf */}
      <Box p={[0.525, -t / 2, (WALL_Z + 0.5) / 2]} s={[1.45, t, 0.5 - WALL_Z]} m={wood} />
      <Box p={[-0.925, -t / 2, 0.23]} s={[1.45, t, 0.54]} m={wood} />
      {[
        [1.2, 0.45],
        [-1.6, 0.45],
        [1.2, -0.58],
      ].map(([x, z], i) => (
        <Box key={i} p={[x, (FLOOR_Y - t) / 2, z]} s={[0.07, -FLOOR_Y - t, 0.07]} m={wood} />
      ))}
      <Box p={[0.525, -t - 0.04, 0.47]} s={[1.38, 0.08, 0.03]} m={wood} />
    </group>
  )
}

/** Worn bookshelf with real books on three shelves (the 20-book encyclopaedia set, varied and tinted). */
function Bookshelf() {
  const shelf = useModel(MODEL.shelf)
  const books = useModel(MODEL.books)
  const obj = useMemo(() => {
    const g = new THREE.Group()
    const s = instance(shelf, { ownMaterials: true })
    s.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) (m.material as THREE.MeshStandardMaterial).color.set('#7a6454')
    })
    // plank top at model y = 0.65 sits flush with the desk surface
    s.position.set(-0.9, -0.65, WALL_Z + 0.291)
    g.add(s)
    const rand = rng(7)
    // plank tops above the desk (model heights minus 0.65)
    const levels = [0, 0.3, 0.61, 1.0]
    const spans: [number, number][] = [
      [-1.5, -0.3],
      [-1.5, -0.3],
      [-1.5, -0.3],
      [-1.5, -0.3],
    ]
    levels.forEach((y, row) => {
      let x = spans[row][0] + rand() * 0.05
      let i = 0
      while (x < spans[row][1] - 0.05) {
        const src = books.children[i % books.children.length]
        i += 1 + Math.floor(rand() * 2)
        const b = instance(src, { ownMaterials: true })
        const half = (new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3()).x * 0.5) || 0.012
        const w = half
        const h = 0.85 + rand() * 0.3
        const lean = rand() < 0.05 ? (rand() - 0.5) * 0.3 : 0
        b.position.set(x + w, y, WALL_Z + 0.44 + rand() * 0.03)
        b.rotation.set(0, 0, lean)
        b.scale.set(1, h, 1)
        b.traverse((o) => {
          const m = o as THREE.Mesh
          if (m.isMesh) (m.material as THREE.MeshStandardMaterial).color.setHSL(rand(), 0.1 + rand() * 0.2, 0.4 + rand() * 0.22)
        })
        g.add(b)
        x += w * 2 + 0.001
      }
    })
    return g
  }, [shelf, books])
  return <primitive object={obj} />
}

export function Room() {
  return (
    <>
      <Environment />
      <Lights />
      <Shell />
      <Desk />
      <Bookshelf />
    </>
  )
}
