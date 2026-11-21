import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useDesktop, type Win } from './state'

interface Props {
  win: Win
  title: string
  focused: boolean
  /** compact layout only: whether this is the single visible window */
  visible: boolean
  children: ReactNode
}

/**
 * Chrome for one window: title bar, controls, keyboard handling and pointer dragging.
 * Position is clamped by the reducer, so a window can never be dragged out of reach.
 */
export function WindowFrame({ win, title, focused, visible, children }: Props) {
  const { dispatch, compact } = useDesktop()
  const ref = useRef<HTMLElement>(null)
  const drag = useRef<{ px: number; py: number; x: number; y: number; scale: number } | null>(null)

  // bring keyboard focus into a window when it is opened or raised
  useEffect(() => {
    const el = ref.current
    if (focused && el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
  }, [focused])

  const close = () => dispatch({ type: 'close', id: win.id })

  const onBarDown = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as HTMLElement).closest('button')) return
    const layer = ref.current?.offsetParent as HTMLElement | null
    // the whole desktop can be scaled while it settles onto the laptop, so convert pointer deltas
    const scale = layer && layer.offsetWidth ? layer.getBoundingClientRect().width / layer.offsetWidth : 1
    drag.current = { px: e.clientX, py: e.clientY, x: win.x, y: win.y, scale: scale || 1 }
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  const onBarMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    dispatch({ type: 'move', id: win.id, x: Math.round(d.x + (e.clientX - d.px) / d.scale), y: Math.round(d.y + (e.clientY - d.py) / d.scale) })
  }
  const onBarUp = () => {
    drag.current = null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape') return
    const t = e.target as HTMLElement
    // let a search field clear itself first
    if (t instanceof HTMLInputElement && t.value) return
    e.stopPropagation()
    close()
  }

  const style = compact ? undefined : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z }
  const cls = ['win', focused ? 'is-focused' : '', win.minimized ? 'is-min' : '', compact ? 'is-compact' : '', compact && !visible ? 'is-hidden' : ''].join(' ')

  return (
    <section
      ref={ref}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      className={cls}
      style={style}
      inert={win.minimized || (compact && !visible)}
      onPointerDownCapture={() => !focused && dispatch({ type: 'focus', id: win.id })}
      onKeyDown={onKeyDown}
    >
      <div className="win__bar" onPointerDown={onBarDown} onPointerMove={onBarMove} onPointerUp={onBarUp} onPointerCancel={onBarUp}>
        <div className="win__ctl">
          {compact ? (
            <button type="button" className="win__back" onClick={() => (win.kind === 'explorer' && win.history.length ? dispatch({ type: 'back', id: win.id }) : close())}>
              <span aria-hidden="true">‹</span> {win.kind === 'explorer' && win.history.length ? 'Back' : 'Desktop'}
            </button>
          ) : (
            <>
              <button type="button" className="win__btn win__btn--close" aria-label={`Close ${title}`} title="Close" onClick={close} />
              <button type="button" className="win__btn win__btn--min" aria-label={`Minimise ${title}`} title="Minimise" onClick={() => dispatch({ type: 'minimize', id: win.id })} />
            </>
          )}
        </div>
        <h2 className="win__title">{title}</h2>
        <div className="win__ctl win__ctl--end" aria-hidden="true" />
      </div>
      <div className="win__body">{children}</div>
    </section>
  )
}
