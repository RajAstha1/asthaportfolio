/** 3x3 matrices stored row-major as number[9]. */
export type M3 = number[]
export type P2 = readonly [number, number]

/** Homography mapping four src points to four dst points (h33 = 1). */
export function homography(src: readonly P2[], dst: readonly P2[]): M3 {
  const A: number[][] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]
    const [u, v] = dst[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  // Gaussian elimination with partial pivoting
  for (let c = 0; c < 8; c++) {
    let piv = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r
    ;[A[c], A[piv]] = [A[piv], A[c]]
    for (let r = c + 1; r < 8; r++) {
      const f = A[r][c] / A[c][c]
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]
    }
  }
  const h = new Array<number>(8).fill(0)
  for (let r = 7; r >= 0; r--) {
    let s = A[r][8]
    for (let k = r + 1; k < 8; k++) s -= A[r][k] * h[k]
    h[r] = s / A[r][r]
  }
  return [...h, 1]
}

export function apply(m: M3, x: number, y: number): [number, number] {
  const w = m[6] * x + m[7] * y + m[8]
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]
}

export function lerpM(a: M3, b: M3, t: number): M3 {
  const m = a.map((v, i) => v + (b[i] - v) * t)
  const n = m[8]
  return m.map((v) => v / n)
}

export function invert(m: M3): M3 {
  const [a, b, c, d, e, f, g, h, i] = m
  const A = e * i - f * h
  const B = -(d * i - f * g)
  const C = d * h - e * g
  const det = a * A + b * B + c * C
  const k = 1 / det
  return [
    A * k, -(b * i - c * h) * k, (b * f - c * e) * k,
    B * k, (a * i - c * g) * k, -(a * f - c * d) * k,
    C * k, -(a * h - b * g) * k, (a * e - b * d) * k,
  ]
}

/** CSS matrix3d() string for a 2D projective transform. */
export function toMatrix3d(m: M3): string {
  const [a, b, c, d, e, f, g, h] = m
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${h},0,0,1,0,${c},${f},0,1)`
}
