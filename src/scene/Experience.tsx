import { Component, Suspense, useEffect, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { CameraRig, FOV } from './CameraRig'
import { Room } from './Room'
import { Props } from './Props'
import { BirdFlock } from './birds/BirdFlock'
import { BirdHint } from './birds/BirdHint'
import { journey } from '../journey/store'

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    window.dispatchEvent(new Event('scene-failed'))
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Mounts only after every model and texture inside the surrounding Suspense has resolved. */
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady())
    return () => cancelAnimationFrame(id)
  }, [onReady])
  return null
}

/** The WebGL canvas: a real 3D workspace. Renders only while the journey stage is on screen and the tab is visible. */
export function Experience({ stageRef }: { stageRef: React.RefObject<HTMLElement | null> }) {
  const [visible, setVisible] = useState(true)
  const [tabActive, setTabActive] = useState(!document.hidden)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '10% 0px' })
    io.observe(el)
    const onVis = () => setTabActive(!document.hidden)
    const onMove = (e: PointerEvent) => {
      journey.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      journey.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pointermove', onMove)
    }
  }, [stageRef])

  return (
    <SceneBoundary>
      <div className={`scene-canvas${ready ? ' is-ready' : ''}`} aria-hidden="true">
        <Canvas
          shadows="soft"
          frameloop={visible && tabActive ? 'always' : 'never'}
          dpr={[1, 1.75]}
          camera={{ fov: FOV, near: 0.03, far: 40, position: [0.1, 0.5, 1.55] }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.74 }}
        >
          <Suspense fallback={null}>
            <Room />
            <Props />
            <BirdFlock />
            <Ready onReady={() => setReady(true)} />
          </Suspense>
          <CameraRig />
        </Canvas>
      </div>
      <BirdHint />
      {!ready && (
        <div className="scene-loading" role="status">
          <span>Setting the table…</span>
        </div>
      )}
    </SceneBoundary>
  )
}
