import * as THREE from 'three'
import { birdsUI } from './birdsUI'
import type { BirdFlightController } from './BirdFlightController'

/**
 * BirdDragController: pointer and keyboard control of individual birds.
 *
 * - Hover (mouse) lights the bird under the pointer and shows a grab cursor.
 * - A mouse press on a bird picks it up at once. A touch must rest on a bird for a moment first, so an ordinary
 *   swipe that happens to start over a bird still scrolls the page; once a bird is held the browser's own
 *   scrolling is suppressed for that gesture only.
 * - While held, the bird follows the pointer on a camera-facing plane through it, clamped to the garden.
 * - Pointer events are never stopped from reaching anyone else, and wheel scrolling is left alone throughout.
 */

const HOLD_MS = 230 // touch press-and-hold before a bird is picked up
const SLOP = 10 // px of finger movement that turns a pending touch into a scroll
const MOUSE_PX = 16
const TOUCH_PX = 30

export class BirdDragController {
  private hover = -1
  private active = -1
  private pointerId = -1
  private pending: { index: number; id: number; x: number; y: number } | null = null
  private timer = 0
  private kb = -1
  private readonly ndc = new THREE.Vector2()
  private readonly raycaster = new THREE.Raycaster()
  private readonly plane = new THREE.Plane()
  private readonly grabOffset = new THREE.Vector3()
  private readonly hit = new THREE.Vector3()
  private readonly dir = new THREE.Vector3()
  private readonly target = new THREE.Vector3()

  constructor(
    private readonly flock: BirdFlightController,
    private readonly dom: HTMLElement,
    private readonly getCamera: () => THREE.PerspectiveCamera,
    /** false while the camera is away from the window (birds not on screen) */
    private readonly isActive: () => boolean,
  ) {}

  attach() {
    const d = this.dom
    d.addEventListener('pointermove', this.onMove)
    d.addEventListener('pointerdown', this.onDown)
    d.addEventListener('pointerup', this.onUp)
    d.addEventListener('pointercancel', this.onUp)
    d.addEventListener('pointerleave', this.onLeave)
    d.addEventListener('touchmove', this.onTouchMove, { passive: false })
  }

  detach() {
    const d = this.dom
    d.removeEventListener('pointermove', this.onMove)
    d.removeEventListener('pointerdown', this.onDown)
    d.removeEventListener('pointerup', this.onUp)
    d.removeEventListener('pointercancel', this.onUp)
    d.removeEventListener('pointerleave', this.onLeave)
    d.removeEventListener('touchmove', this.onTouchMove)
    window.clearTimeout(this.timer)
    this.endDrag()
    this.releaseKeyboard()
    this.flock.setHover(-1)
    d.style.cursor = ''
  }

  // ---- picking ------------------------------------------------------------------------------------------------

  private setRay(e: PointerEvent) {
    const r = this.dom.getBoundingClientRect()
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    const cam = this.getCamera()
    this.raycaster.setFromCamera(this.ndc, cam)
    return { cam, h: r.height }
  }

  private pickAt(e: PointerEvent) {
    const { cam, h } = this.setRay(e)
    const worldPerPxAtUnit = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / h
    return this.flock.pick(this.raycaster.ray, worldPerPxAtUnit, e.pointerType === 'touch' ? TOUCH_PX : MOUSE_PX)
  }

  private setCursor(c: string) {
    if (this.dom.style.cursor !== c) this.dom.style.cursor = c
  }

  // ---- pointer ------------------------------------------------------------------------------------------------

  private onMove = (e: PointerEvent) => {
    if (this.pending && e.pointerId === this.pending.id) {
      if (Math.hypot(e.clientX - this.pending.x, e.clientY - this.pending.y) > SLOP) this.cancelPending() // it is a scroll
      return
    }
    if (this.active >= 0) {
      if (e.pointerId === this.pointerId) this.dragTo(e)
      return
    }
    if (e.pointerType === 'touch' || !this.isActive()) return
    const i = this.pickAt(e)
    if (i !== this.hover) {
      this.hover = i
      this.flock.setHover(i)
    }
    this.setCursor(i >= 0 ? 'grab' : '')
  }

  private onDown = (e: PointerEvent) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || !this.isActive() || this.active >= 0) return
    const i = this.pickAt(e)
    if (i < 0) return
    if (e.pointerType === 'touch') {
      this.pending = { index: i, id: e.pointerId, x: e.clientX, y: e.clientY }
      this.timer = window.setTimeout(() => {
        const p = this.pending
        this.pending = null
        if (p) {
          this.begin(p.index, p.id, e)
          if ('vibrate' in navigator) navigator.vibrate(8)
        }
      }, HOLD_MS)
    } else {
      e.preventDefault() // no text selection or image drag while a bird is picked up
      this.begin(i, e.pointerId, e)
    }
  }

  private onUp = (e: PointerEvent) => {
    if (this.pending && e.pointerId === this.pending.id) this.cancelPending()
    if (this.active >= 0 && e.pointerId === this.pointerId) this.endDrag()
  }

  private onLeave = () => {
    if (this.active >= 0) return
    this.hover = -1
    this.flock.setHover(-1)
    this.setCursor('')
  }

  /** Non-passive on purpose: once a bird is held, this gesture must not also scroll the page. */
  private onTouchMove = (e: TouchEvent) => {
    if (this.active >= 0 && e.cancelable) e.preventDefault()
  }

  private cancelPending() {
    window.clearTimeout(this.timer)
    this.pending = null
  }

  private begin(index: number, pointerId: number, e: PointerEvent) {
    this.releaseKeyboard()
    this.active = index
    this.pointerId = pointerId
    this.hover = -1
    this.flock.setHover(-1)
    this.flock.grab(index)
    birdsUI.dismiss()
    try {
      this.dom.setPointerCapture(pointerId)
    } catch {
      /* the pointer may already be gone */
    }
    // plane through the bird, facing the camera; remember where on the bird we took hold
    const { cam } = this.setRay(e)
    cam.getWorldDirection(this.dir)
    const a = this.flock.agents[index]
    this.plane.setFromNormalAndCoplanarPoint(this.dir, a.pos)
    if (this.raycaster.ray.intersectPlane(this.plane, this.hit)) this.grabOffset.copy(this.hit).sub(a.pos)
    else this.grabOffset.set(0, 0, 0)
    this.setCursor('grabbing')
  }

  private dragTo(e: PointerEvent) {
    const { cam } = this.setRay(e)
    cam.getWorldDirection(this.dir)
    const a = this.flock.agents[this.active]
    this.plane.setFromNormalAndCoplanarPoint(this.dir, a.holdTarget)
    if (this.raycaster.ray.intersectPlane(this.plane, this.hit)) {
      this.target.copy(this.hit).sub(this.grabOffset)
      this.flock.holdAt(this.active, this.target)
    }
  }

  private endDrag() {
    if (this.active < 0) return
    const id = this.pointerId
    this.flock.release(this.active)
    this.active = -1
    this.pointerId = -1
    try {
      if (this.dom.hasPointerCapture(id)) this.dom.releasePointerCapture(id)
    } catch {
      /* already released */
    }
    this.setCursor('')
  }

  // ---- keyboard (driven by the "Move the birds" control) ---------------------------------------------------

  get keyboardIndex() {
    return this.kb
  }

  selectNext() {
    if (this.active >= 0) return
    const n = this.flock.agents.length
    if (this.kb >= 0) this.flock.release(this.kb)
    this.kb = (this.kb + 1) % n
    this.flock.grab(this.kb, true)
    birdsUI.dismiss()
    birdsUI.announce(`Bird ${this.kb + 1} of ${n} selected. Arrow keys move it, plus and minus change its distance, Escape lets it go.`)
  }

  /** Move the selected bird by a step in window space (x right, y up) and depth (z, negative is further away). */
  nudge(dx: number, dy: number, dz: number) {
    if (this.kb >= 0) this.flock.nudge(this.kb, dx, dy, dz)
  }

  releaseKeyboard(announce = false) {
    if (this.kb < 0) return
    this.flock.release(this.kb)
    this.kb = -1
    if (announce) birdsUI.announce('Bird let go. It flies off again.')
  }}
