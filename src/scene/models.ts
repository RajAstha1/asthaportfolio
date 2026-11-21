import * as THREE from 'three'
import { useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** Poly Haven (CC0) glTF models, 1k PBR textures. Sizes are real-world metres. */
export const MODEL = {
  apple: '/models/food_apple_01/food_apple_01.gltf',
  basket: '/models/wicker_basket_01/wicker_basket_01.gltf',
  shelf: '/models/wooden_bookshelf_worn/wooden_bookshelf_worn.gltf',
  books: '/models/book_encyclopedia_set_01/book_encyclopedia_set_01.gltf',
  stationery: '/models/stationery_supplies/stationery_supplies.gltf',
  tea: '/models/tea_set_01/tea_set_01.gltf',
  vase: '/models/ceramic_vase_02/ceramic_vase_02.gltf',
  glasses: '/models/round_spectacles/round_spectacles.gltf',
  ursinia: '/models/flower_ursinia/flower_ursinia.gltf',
  celandine: '/models/celandine_01/celandine_01.gltf',
} as const

export function useModel(url: string): THREE.Group {
  return useLoader(GLTFLoader, url).scene
}

/** Clone a node (or whole model) for placement. Materials stay shared unless `ownMaterials` is set. */
export function instance(src: THREE.Object3D, opts: { ownMaterials?: boolean } = {}): THREE.Object3D {
  const c = src.clone(true)
  c.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.castShadow = true
    m.receiveShadow = true
    if (opts.ownMaterials) m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone()
  })
  return c
}

/** Pull one named node out of a model, with its group offset removed so it can be placed freely. */
export function part(model: THREE.Object3D, name: string, opts: { ownMaterials?: boolean } = {}): THREE.Object3D {
  const node = model.getObjectByName(name)
  if (!node) throw new Error(`model part not found: ${name}`)
  const c = instance(node, opts)
  c.position.set(0, 0, 0)
  c.rotation.set(0, 0, 0)
  c.scale.set(1, 1, 1)
  return c
}

/** Small deterministic PRNG so layouts are identical on every load. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
