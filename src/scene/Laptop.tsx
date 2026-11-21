import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { journey } from '../journey/store'
import { LAPTOP, LAPTOP_DIM as D } from './layout'
import { lighting } from './lightingState'
import { createScreenTexture } from './screenTexture'

/** Key rows as [label, width in key units]. */
const ROWS: [string, number][][] = [
  [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 1] as [string, number]), ['⏻', 1]],
  [...'`1234567890-='.split('').map((c) => [c, 1] as [string, number]), ['delete', 1.6]],
  [['tab', 1.6], ...'qwertyuiop[]\\'.split('').map((c) => [c, 1] as [string, number])],
  [['caps', 1.9], ...'asdfghjkl;\''.split('').map((c) => [c, 1] as [string, number]), ['return', 1.9]],
  [['shift', 2.4], ...'zxcvbnm,./'.split('').map((c) => [c, 1] as [string, number]), ['shift', 2.4]],
  [['fn', 1], ['ctrl', 1], ['opt', 1], ['cmd', 1.25], ['', 5.2], ['cmd', 1.25], ['opt', 1], ['◂', 0.9], ['▴▾', 0.9], ['▸', 0.9]],
]

const KB_W = 0.276
const KB_Z0 = -D.d / 2 + 0.014
const PITCH = 0.0185
const FN_PITCH = 0.0125
const GAP = 0.0016

interface Key {
  x: number
  z: number
  w: number
  h: number
  label: string
}

function layoutKeys(): Key[] {
  const keys: Key[] = []
  let z = KB_Z0
  ROWS.forEach((row, r) => {
    const h = r === 0 ? FN_PITCH : PITCH
    const total = row.reduce((s, [, w]) => s + w, 0)
    const unit = KB_W / total
    let x = -KB_W / 2
    for (const [label, w] of row) {
      keys.push({ x: x + (w * unit) / 2, z: z + h / 2, w: w * unit - GAP, h: h - GAP, label })
      x += w * unit
    }
    z += h
  })
  return keys
}

/** One transparent texture carrying every key legend, laid over the key tops. */
function legendTexture(keys: Key[], width: number, depth: number) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = Math.round((2048 * depth) / width)
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  g.fillStyle = 'rgba(235,235,238,0.88)'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const k = c.width / width
  for (const key of keys) {
    if (!key.label) continue
    const px = (key.x + width / 2) * k
    const py = (key.z - KB_Z0 + 0.0008) * k
    const long = key.label.length > 1
    g.font = `${Math.round((long ? 0.0046 : 0.0074) * k)}px 'Inter Variable', system-ui, sans-serif`
    g.fillText(key.label, px, py)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

/**
 * Modern aluminium laptop built from separate parts: base, top deck, 78 individual keys, trackpad,
 * hinge, lid shell, bezel, webcam, and a dedicated display surface carrying the portfolio interface.
 */
export function Laptop() {
  const screenRef = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.PointLight>(null)
  const keysRef = useRef<THREE.InstancedMesh>(null)

  const parts = useMemo(() => {
    const alu = new THREE.MeshStandardMaterial({ color: '#cfd0d2', metalness: 1, roughness: 0.4, envMapIntensity: 1.5 })
    const aluDark = new THREE.MeshStandardMaterial({ color: '#9b9ca0', metalness: 1, roughness: 0.5, envMapIntensity: 1.3 })
    const keyMat = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.5, metalness: 0.1 })
    const well = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.8 })
    const glass = new THREE.MeshStandardMaterial({ color: '#c3c4c7', metalness: 0.8, roughness: 0.25, envMapIntensity: 1.3 })
    const bezel = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.25, metalness: 0.2 })
    const keys = layoutKeys()
    return {
      alu,
      aluDark,
      keyMat,
      well,
      glass,
      bezel,
      keys,
      base: new RoundedBoxGeometry(D.w, D.t, D.d, 4, 0.004),
      lid: new RoundedBoxGeometry(D.w, D.lidH, D.lidT, 4, 0.0035),
      trackpad: new RoundedBoxGeometry(0.118, 0.0012, 0.074, 2, 0.0006),
      keyGeo: new RoundedBoxGeometry(1, 0.0042, 1, 2, 0.0014),
      legend: legendTexture(keys, KB_W, ROWS.reduce((s, _, r) => s + (r === 0 ? FN_PITCH : PITCH), 0)),
      screenTex: createScreenTexture(),
    }
  }, [])

  useEffect(() => {
    const mesh = keysRef.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    parts.keys.forEach((k, i) => {
      m.compose(new THREE.Vector3(k.x, D.t + 0.0003, k.z), new THREE.Quaternion(), new THREE.Vector3(k.w, 1, k.h))
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [parts])

  useEffect(() => {
    journey.screen = screenRef.current
    return () => {
      journey.screen = null
    }
  }, [])

  useFrame(() => {
    // the display warms up as the visitor approaches
    const k = (0.8 + 0.2 * Math.min(1, journey.u * 2)) * lighting.current.screenGain
    if (screenRef.current) (screenRef.current.material as THREE.MeshBasicMaterial).color.setScalar(k)
    if (glow.current) glow.current.intensity = 0.04 + 0.12 * Math.min(1, journey.u * 2)
  })

  const hingeZ = -D.d / 2 + 0.004
  const kbDepth = ROWS.reduce((s, _, r) => s + (r === 0 ? FN_PITCH : PITCH), 0)

  return (
    <group position={[LAPTOP.x, 0, LAPTOP.z]} rotation={[0, LAPTOP.yaw, 0]} scale={LAPTOP.scale}>
      {/* base */}
      <mesh geometry={parts.base} material={parts.alu} position={[0, D.t / 2, 0]} castShadow receiveShadow />
      {/* keyboard well, keys, legends */}
      <mesh position={[0, D.t + 0.0002, KB_Z0 + kbDepth / 2]} rotation={[-Math.PI / 2, 0, 0]} material={parts.well} receiveShadow>
        <planeGeometry args={[KB_W + 0.006, kbDepth + 0.006]} />
      </mesh>
      <instancedMesh ref={keysRef} args={[parts.keyGeo, parts.keyMat, parts.keys.length]} castShadow receiveShadow />
      <mesh position={[0, D.t + 0.0026, KB_Z0 + kbDepth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[KB_W, kbDepth]} />
        <meshBasicMaterial map={parts.legend} transparent depthWrite={false} toneMapped={false} opacity={0.75} />
      </mesh>
      {/* trackpad */}
      <mesh geometry={parts.trackpad} material={parts.glass} position={[0, D.t + 0.0003, 0.073]} receiveShadow />
      {/* speaker grilles either side of the keys */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.1475, D.t + 0.0003, KB_Z0 + kbDepth / 2]} rotation={[-Math.PI / 2, 0, 0]} material={parts.aluDark}>
          <planeGeometry args={[0.006, kbDepth * 0.9]} />
        </mesh>
      ))}
      {/* hinge */}
      <mesh position={[0, D.t + 0.001, hingeZ]} rotation={[0, 0, Math.PI / 2]} material={parts.aluDark} castShadow>
        <cylinderGeometry args={[0.0042, 0.0042, 0.2, 20]} />
      </mesh>
      {/* lid: pivots on the hinge, leaning back past vertical */}
      <group position={[0, D.t + 0.001, hingeZ]} rotation={[D.lidTilt, 0, 0]}>
        <mesh geometry={parts.lid} material={parts.alu} position={[0, D.lidH / 2 + 0.002, 0]} castShadow receiveShadow />
        <mesh position={[0, D.lidH / 2 + 0.002, D.lidT / 2 + 0.0004]} material={parts.bezel}>
          <planeGeometry args={[D.w - 0.006, D.lidH - 0.006]} />
        </mesh>
        <mesh position={[0, D.lidH - 0.0075, D.lidT / 2 + 0.0008]}>
          <circleGeometry args={[0.0013, 16]} />
          <meshBasicMaterial color="#1b2a3a" />
        </mesh>
        {/* the display surface: the portfolio interface is projected onto exactly this quad */}
        <mesh ref={screenRef} position={[0, D.screenY, D.lidT / 2 + 0.0007]}>
          <planeGeometry args={[D.screenW, D.screenH]} />
          <meshBasicMaterial map={parts.screenTex} color="#bdb7ac" toneMapped={false} />
        </mesh>
        <pointLight ref={glow} position={[0, D.screenY - 0.03, 0.2]} color="#fff2dc" distance={1.1} decay={2} intensity={0.05} />
      </group>
    </group>
  )
}
