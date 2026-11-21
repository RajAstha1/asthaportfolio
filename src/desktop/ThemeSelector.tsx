import { useEffect, useState } from 'react'

export type DesktopTheme = 'ivory' | 'sage' | 'walnut'
const THEMES: { id: DesktopTheme; label: string; dot: string }[] = [
  { id: 'ivory', label: 'Ivory', dot: '#efe6d4' },
  { id: 'sage', label: 'Sage', dot: '#9db095' },
  { id: 'walnut', label: 'Walnut', dot: '#4a3626' },
]
const KEY = 'ihw-desktop-theme'

export function useDesktopTheme(): [DesktopTheme, (t: DesktopTheme) => void] {
  const [theme, setTheme] = useState<DesktopTheme>(() => {
    try {
      const v = window.localStorage.getItem(KEY) as DesktopTheme | null
      return THEMES.some((t) => t.id === v) ? (v as DesktopTheme) : 'ivory'
    } catch {
      return 'ivory'
    }
  })
  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, theme)
    } catch {
      /* ignore */
    }
  }, [theme])
  return [theme, setTheme]
}

/**
 * Colour theme of the desktop interface only. It is independent from the Lighting Studio, which
 * changes the lights of the physical 3D room.
 */
export function ThemeSelector({ value, onChange }: { value: DesktopTheme; onChange: (t: DesktopTheme) => void }) {
  return (
    <div className="dtheme" role="radiogroup" aria-label="Desktop theme">
      {THEMES.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={value === t.id} aria-label={`${t.label} desktop theme`} title={`${t.label} desktop theme`} className="dtheme__dot" style={{ background: t.dot }} onClick={() => onChange(t.id)} />
      ))}
    </div>
  )
}
