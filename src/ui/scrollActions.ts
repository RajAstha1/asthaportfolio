import { gsap } from 'gsap'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { prefersReducedMotion } from '../lib/capabilities'

gsap.registerPlugin(ScrollToPlugin)

function journeyRange() {
  const el = document.getElementById('journey')
  if (!el) return null
  return { top: el.offsetTop, range: el.offsetHeight - window.innerHeight }
}

/** Scroll to the end of the journey, where the laptop screen fills the viewport and the desktop is usable. */
export function jumpToDesktop() {
  const j = journeyRange()
  if (!j) return
  gsap.killTweensOf(window)
  window.scrollTo({ top: j.top + j.range, behavior: 'auto' })
}

/** Travel back out of the screen to the physical workspace (the camera follows the scroll position in reverse). */
export function leaveDesktop() {
  const j = journeyRange()
  if (!j) return
  const y = j.top + j.range * 0.42
  if (prefersReducedMotion()) return window.scrollTo({ top: y, behavior: 'auto' })
  gsap.to(window, { scrollTo: { y, autoKill: true }, duration: 2.4, ease: 'power2.inOut', overwrite: true })
}
