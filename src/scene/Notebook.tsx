import { useMemo } from 'react'
import * as THREE from 'three'
import { rng } from './models'

/** Ruled paper with a little handwriting-like scribble, drawn once. */
function paperTexture(seed: number, written: boolean) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 672
  const g = c.getContext('2d')!
  g.fillStyle = '#f1e9d6'
  g.fillRect(0, 0, c.width, c.height)
  // paper grain
  const rand = rng(seed)
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(120,95,60,${0.015 + rand() * 0.03})`
    g.fillRect(rand() * c.width, rand() * c.height, 1 + rand() * 2, 1)
  }
  g.strokeStyle = 'rgba(80,110,140,0.35)'
  g.lineWidth = 1.4
  for (let y = 70; y < c.height - 30; y += 34) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(c.width, y)
    g.stroke()
  }
  g.strokeStyle = 'rgba(190,80,70,0.35)'
  g.beginPath()
  g.moveTo(64, 0)
  g.lineTo(64, c.height)
  g.stroke()
  if (written) {
    g.strokeStyle = 'rgba(40,45,70,0.8)'
    g.lineWidth = 2
    g.lineCap = 'round'
    for (let y = 62; y < c.height - 150; y += 34) {
      let x = 80
      const end = 420 - rand() * (rand() < 0.3 ? 220 : 40)
      while (x < end) {
        const w = 14 + rand() * 38
        g.beginPath()
        g.moveTo(x, y)
        for (let k = 0; k < 4; k++) {
          g.quadraticCurveTo(x + (w * (k + 0.5)) / 4, y - 8 - rand() * 14, x + (w * (k + 1)) / 4, y - rand() * 4)
        }
        g.stroke()
        x += w + 10 + rand() * 8
      }
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const PAGE_W = 0.15
const PAGE_D = 0.21
const PAGES = 22

/**
 * Open spiral notebook: two cover boards, 22 individually positioned pages per side
 * (each with its own offset and curl), and 16 steel binding rings along the spine.
 */
export function Notebook(props: { position: [number, number, number]; rotationY?: number }) {
  const { left, right, edgeMat, coverMat, ringMat, rings } = useMemo(() => {
    const rand = rng(11)
    const build = (side: -1 | 1) => {
      const pages: { y: number; dx: number; ry: number; rz: number }[] = []
      for (let i = 0; i < PAGES; i++) {
        pages.push({ y: 0.0052 + i * 0.00042, dx: (rand() - 0.5) * 0.0025, ry: (rand() - 0.5) * 0.012, rz: side * (-0.006 - i * 0.0007 - rand() * 0.002) })
      }
      return pages
    }
    return {
      left: build(-1),
      right: build(1),
      edgeMat: new THREE.MeshStandardMaterial({ color: '#e4d9bf', roughness: 0.95 }),
      coverMat: new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.6 }),
      ringMat: new THREE.MeshStandardMaterial({ color: '#c7c9cc', metalness: 0.95, roughness: 0.3 }),
      rings: Array.from({ length: 16 }, (_, i) => -PAGE_D / 2 + 0.012 + (i * (PAGE_D - 0.024)) / 15),
    }
  }, [])
  const texL = useMemo(() => paperTexture(3, true), [])
  const texR = useMemo(() => paperTexture(5, true), [])

  const side = (s: -1 | 1, pages: typeof left) => (
    <group position={[s * 0.006, 0, 0]}>
      <mesh position={[s * (PAGE_W / 2 + 0.01), 0.002, 0]} material={coverMat} castShadow receiveShadow>
        <boxGeometry args={[PAGE_W + 0.02, 0.004, PAGE_D + 0.012]} />
      </mesh>
      {pages.map((p, i) => (
        <group key={i} position={[s * 0.002, p.y, 0]} rotation={[0, p.ry, p.rz]}>
          {i === pages.length - 1 ? (
            <mesh position={[s * (PAGE_W / 2 + p.dx), 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[PAGE_W, 0.0004, PAGE_D]} />
              <meshStandardMaterial map={s < 0 ? texL : texR} roughness={0.9} />
            </mesh>
          ) : (
            <mesh position={[s * (PAGE_W / 2 + p.dx), 0, 0]} material={edgeMat} castShadow receiveShadow>
              <boxGeometry args={[PAGE_W, 0.0004, PAGE_D]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )

  return (
    <group position={props.position} rotation={[0, props.rotationY ?? 0, 0]}>
      {side(-1, left)}
      {side(1, right)}
      {rings.map((z, i) => (
        <mesh key={i} position={[0, 0.0125, z]} material={ringMat} castShadow>
          <torusGeometry args={[0.0075, 0.0012, 8, 24]} />
        </mesh>
      ))}
    </group>
  )
}
