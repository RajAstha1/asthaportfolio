import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useExperienceMode } from '../lib/capabilities'
import { journey } from '../journey/store'
import { Hero } from './Hero'
import { ScreenOverlay } from './ScreenOverlay'
import { LightingStudio } from './LightingStudio'
import { DesktopShell } from '../desktop/DesktopShell'

gsap.registerPlugin(ScrollTrigger)

// The 3D scene (three + r3f) is only downloaded when the full experience runs.
const Experience3D = lazy(() => import('../scene/Experience').then((m) => ({ default: m.Experience })))

function Journey() {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLElement>(null)

  // One ScrollTrigger is the only scroll listener driving the whole journey.
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => (journey.target = self.progress),
        onRefresh: (self) => (journey.target = self.progress),
      })
    }, sectionRef)
    return () => {
      ctx.revert()
      journey.target = 0
      journey.progress = 0
    }
  }, [])

  return (
    <section id="journey" className="journey" ref={sectionRef} aria-label="Introduction">
      <section className="stage" ref={stageRef}>
        <Suspense fallback={<div className="scene-loading" role="status"><span>Setting the table…</span></div>}>
          <Experience3D stageRef={stageRef} />
        </Suspense>
        <div className="stage__scrim" aria-hidden="true" />
        <Hero />
        <LightingStudio />
        <ScreenOverlay />
      </section>
    </section>
  )
}

export function Home() {
  const mode = useExperienceMode()

  // Resize / mode switches: recompute trigger positions.
  useEffect(() => {
    const onResize = () => ScrollTrigger.refresh()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <main id="main" tabIndex={-1}>
      {mode === 'full' ? (
        <Journey />
      ) : (
        // No 3D (phones, reduced motion, no WebGL): the desktop is the page, as a single-window file browser on small screens.
        <div className="lite-desktop">
          <DesktopShell />
        </div>
      )}
    </main>
  )
}
