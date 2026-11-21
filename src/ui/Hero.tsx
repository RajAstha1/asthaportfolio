import { useEffect, useRef } from 'react'
import { site } from '../content/site'
import { journey } from '../journey/store'

function HeroCopy() {
  const h = site.hero
  return (
    <>
      {/* kept for screen readers and SEO, hidden visually */}
      <h1 className="sr-only">
        {site.name}. {h.headline}
      </h1>
    </>
  )
}

/** Hero copy layered over the 3D workspace. Opacity is driven by scroll progress. */
export function Hero() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    journey.hero = ref.current
    return () => {
      journey.hero = null
    }
  }, [])
  return (
    <div className="hero" ref={ref}>
      <HeroCopy />
      <div className="hero__cue" aria-hidden="true">
        <span>{site.hero.cue}</span>
        <i />
      </div>
    </div>
  )
}
