import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { getNode, isFolder, ROOT } from './fs'

export const MENU_H = 32
export const DOCK_H = 84
/** Containers narrower than this get the single-window, file-browser layout. */
export const COMPACT_W = 720

export type WinKind = 'explorer' | 'viewer'

export interface Win {
  id: string
  kind: WinKind
  /** explorer: the folder currently shown. viewer: the file shown. */
  nodeId: string
  /** explorer only: folders visited before the current one */
  history: string[]
  x: number
  y: number
  w: number
  h: number
  minimized: boolean
  z: number
}

export interface DesktopState {
  windows: Win[]
  bounds: { w: number; h: number }
  zTop: number
  seq: number
  selected: string | null
}

export type Action =
  | { type: 'bounds'; w: number; h: number }
  | { type: 'open'; nodeId: string }
  | { type: 'navigate'; id: string; nodeId: string }
  | { type: 'back'; id: string }
  | { type: 'close'; id: string }
  | { type: 'closeAll' }
  | { type: 'focus'; id: string }
  | { type: 'minimize'; id: string }
  | { type: 'move'; id: string; x: number; y: number }
  | { type: 'select'; nodeId: string | null }

export const initialState: DesktopState = { windows: [], bounds: { w: 1280, h: 800 }, zTop: 1, seq: 0, selected: null }

const SIZE: Record<string, [number, number]> = {
  explorer: [700, 450],
  project: [780, 560],
  resume: [660, 600],
  contact: [520, 470],
  default: [620, 540],
}

function sizeFor(kind: WinKind, nodeKind: string): [number, number] {
  if (kind === 'explorer') return SIZE.explorer
  return SIZE[nodeKind] ?? SIZE.default
}

/** Keep a window fully inside the area between the menu bar and the dock. */
export function clampWin(w: Win, b: { w: number; h: number }): Win {
  const top = MENU_H
  const bottom = b.h - DOCK_H
  const width = Math.min(w.w, Math.max(280, b.w - 16))
  const height = Math.min(w.h, Math.max(200, bottom - top - 8))
  const x = Math.min(Math.max(0, w.x), Math.max(0, b.w - width))
  const y = Math.min(Math.max(top, w.y), Math.max(top, bottom - height))
  return x === w.x && y === w.y && width === w.w && height === w.h ? w : { ...w, x, y, w: width, h: height }
}

/** The window currently on top among those that are visible. */
export function topWindow(windows: Win[]): Win | undefined {
  return windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0]
}

/** Does this window currently present `nodeId`? (Used by the dock's running indicators.) */
export const showsNode = (w: Win, nodeId: string) => w.nodeId === nodeId

export function reducer(s: DesktopState, a: Action): DesktopState {
  switch (a.type) {
    case 'bounds': {
      if (s.bounds.w === a.w && s.bounds.h === a.h) return s
      const bounds = { w: a.w, h: a.h }
      return { ...s, bounds, windows: s.windows.map((w) => clampWin(w, bounds)) }
    }
    case 'open': {
      const node = getNode(a.nodeId)
      if (!node) return s
      const kind: WinKind = isFolder(node) ? 'explorer' : 'viewer'
      // an existing window already showing this node is brought forward instead of duplicated
      const existing = s.windows.find((w) => w.kind === kind && w.nodeId === a.nodeId)
      if (existing) return raise(s, existing.id)
      const [w, h] = sizeFor(kind, node.kind)
      const n = s.windows.length
      const win = clampWin(
        {
          id: `w${s.seq + 1}`,
          kind,
          nodeId: a.nodeId,
          history: [],
          x: Math.round((s.bounds.w - w) / 2 + ((n % 5) - 2) * 32),
          y: MENU_H + 18 + (n % 5) * 28,
          w,
          h,
          minimized: false,
          z: s.zTop + 1,
        },
        s.bounds,
      )
      return { ...s, windows: [...s.windows, win], zTop: s.zTop + 1, seq: s.seq + 1, selected: null }
    }
    case 'navigate':
      return {
        ...s,
        windows: s.windows.map((w) => (w.id === a.id && w.nodeId !== a.nodeId ? { ...w, history: [...w.history, w.nodeId], nodeId: a.nodeId } : w)),
      }
    case 'back':
      return {
        ...s,
        windows: s.windows.map((w) => {
          if (w.id !== a.id || w.history.length === 0) return w
          return { ...w, nodeId: w.history[w.history.length - 1], history: w.history.slice(0, -1) }
        }),
      }
    case 'close':
      return { ...s, windows: s.windows.filter((w) => w.id !== a.id) }
    case 'closeAll':
      return { ...s, windows: [] }
    case 'focus':
      return raise(s, a.id)
    case 'minimize':
      return { ...s, windows: s.windows.map((w) => (w.id === a.id ? { ...w, minimized: true } : w)) }
    case 'move':
      return { ...s, windows: s.windows.map((w) => (w.id === a.id ? clampWin({ ...w, x: a.x, y: a.y }, s.bounds) : w)) }
    case 'select':
      return s.selected === a.nodeId ? s : { ...s, selected: a.nodeId }
  }
}

function raise(s: DesktopState, id: string): DesktopState {
  const win = s.windows.find((w) => w.id === id)
  if (!win) return s
  const top = topWindow(s.windows)
  if (top?.id === id && !win.minimized) return s
  return { ...s, zTop: s.zTop + 1, windows: s.windows.map((w) => (w.id === id ? { ...w, minimized: false, z: s.zTop + 1 } : w)) }
}

interface Ctx {
  state: DesktopState
  dispatch: Dispatch<Action>
  /** true when the container is too narrow for overlapping windows */
  compact: boolean
}

const DesktopCtx = createContext<Ctx | null>(null)

export function DesktopProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const compact = state.bounds.w < COMPACT_W
  const value = useMemo(() => ({ state, dispatch, compact }), [state, compact])
  return <DesktopCtx.Provider value={value}>{children}</DesktopCtx.Provider>
}

export function useDesktop(): Ctx {
  const c = useContext(DesktopCtx)
  if (!c) throw new Error('useDesktop must be used inside <DesktopProvider>')
  return c
}

export { ROOT }
