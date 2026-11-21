import * as THREE from 'three'
import { site } from '../content/site'
import { projects } from '../content/projects'
import { SCREEN_H, SCREEN_W } from '../journey/store'

const PALETTES = {
  ivory: { bg: '#f3eee4', bar: '#f7f2e8', panel: '#e7decd', paper: '#fbf8f1', ink: '#33261b', soft: '#6f5e4c', accent: '#b0674a', note: '#6a4a32' },
  sage: { bg: '#e8ece1', bar: '#f0f5ea', panel: '#d9e1d0', paper: '#f8faf4', ink: '#2b3829', soft: '#5b6b57', accent: '#b0674a', note: '#4d5f48' },
  walnut: { bg: '#2c2118', bar: '#2e2219', panel: '#3a2b20', paper: '#4a392b', ink: '#efe4d0', soft: '#bba993', accent: '#c9835e', note: '#e0c9a8' },
} as const

function palette() {
  try {
    const t = window.localStorage.getItem('ihw-desktop-theme') as keyof typeof PALETTES | null
    return PALETTES[t && t in PALETTES ? t : 'ivory']
  } catch {
    return PALETTES.ivory
  }
}

/**
 * What the laptop display shows while it is still a 3D surface: a miniature of the desktop that takes over
 * (as real, interactive DOM) once the camera is aligned with the screen, so the hand-off is seamless.
 */
export function createScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = SCREEN_W
  c.height = SCREEN_H
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 16

  const draw = () => {
    const g = c.getContext('2d')!
    const P = palette()
    const serif = "'Fraunces Variable', Georgia, serif"
    const sans = "'Inter Variable', system-ui, sans-serif"
    const rr = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
      g.beginPath()
      g.roundRect(x, y, w, h, r)
      g.fillStyle = fill
      g.fill()
    }
    const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => {
      g.font = font
      g.fillStyle = color
      g.textAlign = align
      g.fillText(s, x, y)
    }

    g.fillStyle = P.bg
    g.fillRect(0, 0, c.width, c.height)
    // menu bar
    g.fillStyle = P.bar
    g.fillRect(0, 0, c.width, 32)
    text('✦', 16, 21, `13px ${sans}`, P.accent)
    text(site.name, 36, 21, `600 13px ${serif}`, P.ink)
    text('Desktop', 36 + g.measureText(site.name).width + 14, 21, `12.5px ${sans}`, P.soft)

    // boards: My Folders / Notes / Important
    rr(28, 54, 670, 322, 6, P.panel)
    rr(716, 54, 536, 122, 6, P.panel)
    rr(716, 194, 536, 182, 6, P.panel)
    g.save()
    g.letterSpacing = '3.6px'
    text('MY FOLDERS', 363, 87, `600 12px ${sans}`, P.ink, 'center')
    text('NOTES', 984, 87, `600 12px ${sans}`, P.ink, 'center')
    text('IMPORTANT', 984, 227, `600 12px ${sans}`, P.ink, 'center')
    g.restore()
    text(site.desktop.note.slice(0, 44), 984, 134, `italic 500 21px ${serif}`, P.note, 'center')

    const icon = (x: number, label: string, y: number, tone: string) => {
      rr(x + 17, y, 84, 84, 2, P.paper)
      rr(x + 35, y + 22, 48, 40, 5, tone)
      text(label, x + 59, y + 108, `500 12.5px ${sans}`, P.ink, 'center')
    }
    const sage = '#9cb095'
    const clay = '#cb8666'
    const sand = '#cdb48c'
    ;[
      [176, 'My Work', sage],
      [304, 'Skills & Experience', clay],
      [432, 'Creative Journal', sand],
    ].forEach(([x, l, t]) => icon(x as number, l as string, 112, t as string))
    ;[
      [797, 'About Me.pdf', clay],
      [925, 'Resume.pdf', clay],
      [1053, "Let's Connect.txt", sand],
    ].forEach(([x, l, t]) => icon(x as number, l as string, 252, t as string))

    // pinned work
    g.save()
    g.letterSpacing = '3.6px'
    text('PINNED WORK', 640, 424, `600 12px ${sans}`, P.ink, 'center')
    g.restore()
    projects.slice(0, 6).forEach((p, i) => {
      const x = 34 + i * 156
      rr(x, 450, 138, 108, 1, '#fffdf8')
      rr(x + 7, 457, 124, 80, 1, ['#9c5333', '#5f7a47', '#b98a3c'][i % 3])
      text(p.title, x + 69, 553, `500 12px ${serif}`, '#33261b', 'center')
    })

    // dock
    rr(474, 716, 332, 74, 20, P.bar)
    for (let i = 0; i < 5; i++) rr(486 + i * 64 + 4, 724, 48, 48, 12, P.paper)

    tex.needsUpdate = true
  }
  draw()
  void document.fonts?.ready.then(draw)
  return tex
}
