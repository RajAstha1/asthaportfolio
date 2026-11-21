import type { GlyphKind } from './fs'

/** Flat, warm file glyphs drawn in one consistent style. Purely decorative: the label carries the meaning. */
export function Glyph({ kind, tone = 'sage', size = 48 }: { kind: GlyphKind; tone?: 'sage' | 'clay' | 'sand'; size?: number }) {
  const c = {
    sage: { back: '#7f9479', front: '#9cb095', line: '#5f7459' },
    clay: { back: '#b3694a', front: '#cb8666', line: '#8c4a30' },
    sand: { back: '#b59a72', front: '#cdb48c', line: '#8d7550' },
  }[tone]
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true" focusable="false" className="glyph">
      {kind === 'folder' && (
        <>
          <path d="M6 14a4 4 0 0 1 4-4h12l5 5h19a4 4 0 0 1 4 4v25a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" fill={c.back} />
          <path d="M6 22a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v21a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" fill={c.front} />
          <path d="M6 22h44" stroke="#fff" strokeOpacity=".35" />
        </>
      )}
      {(kind === 'pdf' || kind === 'txt') && (
        <>
          <path d="M13 5h22l10 10v34a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z" fill="#fbf7ee" stroke="#cbbfa8" />
          <path d="M35 5v10h10" fill="#e8dfcd" stroke="#cbbfa8" />
          {kind === 'pdf' ? (
            <>
              <rect x="15" y="30" width="26" height="11" rx="2" fill={c.back} />
              <text x="28" y="38.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff" fontFamily="Inter Variable, system-ui, sans-serif">
                PDF
              </text>
              <path d="M16 20h12M16 25h20" stroke="#b8ab92" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : (
            <path d="M16 22h24M16 28h24M16 34h24M16 40h14" stroke="#b8ab92" strokeWidth="2" strokeLinecap="round" />
          )}
        </>
      )}
      {kind === 'book' && (
        <>
          <rect x="11" y="6" width="34" height="44" rx="3" fill={c.back} />
          <rect x="15" y="6" width="30" height="44" rx="3" fill={c.front} />
          <path d="M21 16h18M21 22h12" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
          <path d="M34 50V38l3 2 3-2v12" fill="#c9604a" />
        </>
      )}
      {kind === 'image' && (
        <>
          <rect x="7" y="9" width="42" height="38" rx="3" fill="#fbf7ee" stroke="#cbbfa8" />
          <rect x="11" y="13" width="34" height="24" fill={c.front} />
          <circle cx="20" cy="21" r="3.5" fill="#fbf7ee" fillOpacity=".8" />
          <path d="M11 37l10-9 8 7 6-5 10 8v0H11Z" fill={c.line} fillOpacity=".7" />
        </>
      )}
    </svg>
  )
}
