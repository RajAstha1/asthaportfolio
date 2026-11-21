import { useEffect, useId, useRef, useState } from 'react'
import { THEMES, setTheme, useThemeId, type ThemeId } from '../lighting/themes'
import { setLampBrightness, toggleLamp, useLamp } from '../lighting/lamp'

/** Compact lighting-theme picker. Selecting a theme changes the 3D scene's lights (see scene/lightingState.ts). */
export function LightingStudio() {
  const [open, setOpen] = useState(false)
  const active = useThemeId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    // move focus to the selected theme so arrow keys work straight away
    root.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="studio" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="studio__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Lighting Studio"
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {open && (
        <div id={panelId} className="studio__panel">
        <fieldset className="studio__themes">
          <legend className="studio__title">Lighting Studio</legend>
          {THEMES.map((t) => (
            <label key={t.id} className={`studio__option${t.id === active ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="lighting-theme"
                value={t.id}
                checked={t.id === active}
                onChange={() => setTheme(t.id as ThemeId)}
              />
              <span className="studio__swatch" style={{ background: `linear-gradient(135deg, ${t.swatch[0]} 0 50%, ${t.swatch[1]} 50% 100%)` }} aria-hidden="true" />
              <span className="studio__label">{t.label}</span>
            </label>
          ))}
        </fieldset>
        <LampControls />
        </div>
      )}
    </div>
  )
}

/** Desk lamp switch and brightness. The slider stores its level even while the lamp is off. */
function LampControls() {
  const lamp = useLamp()
  const sliderId = useId()
  const pct = Math.round(lamp.brightness * 100)
  return (
    <div className="studio__lamp">
      <div className="studio__lamp-row">
        <span className="studio__title studio__title--inline">Desk lamp</span>
        <button type="button" className="studio__switch" role="switch" aria-checked={lamp.on} onClick={toggleLamp}>
          <span className="studio__switch-track" aria-hidden="true">
            <span className="studio__switch-thumb" />
          </span>
          <span>{lamp.on ? 'On' : 'Off'}</span>
        </button>
      </div>
      <label className="studio__slider" htmlFor={sliderId} data-off={!lamp.on}>
        <span className="studio__slider-label">
          <span>Brightness</span>
          <span aria-hidden="true">{pct}%</span>
        </span>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          aria-valuetext={`${pct}%${lamp.on ? '' : ', lamp off'}`}
          style={{ '--fill': `${pct}%` } as React.CSSProperties}
          onChange={(e) => setLampBrightness(Number(e.currentTarget.value) / 100)}
        />
      </label>
    </div>
  )
}
