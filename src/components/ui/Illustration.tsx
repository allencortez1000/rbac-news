import { cx } from '@/lib/cx'

export type IllustrationName = 'broadcast' | 'program' | 'digital' | 'pr' | 'campaign' | 'film' | 'news' | 'entertainment' | 'sports'

interface IllustrationProps {
  name: IllustrationName
  /** Width and height in pixels; the drawing is on a 120 × 120 grid. */
  size?: number
  className?: string
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** The site's red line drawings: a broadcast mast, a studio microphone, stacked screens and so on. */
export function Illustration({ name, size = 120, className }: IllustrationProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={cx('text-rbac-red', className)}>
      {name === 'broadcast' && (
        <g {...stroke}>
          {[14, 26, 38, 50].map((r) => (
            <path key={r} d={`M${60 - r} ${60 + 0.2 * r} A ${r} ${r} 0 0 1 ${60 + r} ${60 + 0.2 * r}`} />
          ))}
          <circle cx="60" cy="62" r="4" />
          <path d="M60 66v40M48 106h24" />
        </g>
      )}
      {name === 'program' && (
        <g {...stroke}>
          <rect x="44" y="14" width="32" height="56" rx="16" />
          {[28, 38, 48, 58].map((y) => (
            <path key={y} d={`M50 ${y}h20`} />
          ))}
          <path d="M32 54a28 28 0 0 0 56 0M60 82v24M44 106h32" />
        </g>
      )}
      {name === 'digital' && (
        <g {...stroke}>
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M60 ${22 + 16 * i} L100 ${38 + 16 * i} L60 ${54 + 16 * i} L20 ${38 + 16 * i} Z`} />
          ))}
        </g>
      )}
      {name === 'pr' && (
        <g {...stroke}>
          <path d="M18 50v20h16l40 22V28L34 50z" />
          <path d="M34 70l6 26h12l-6-26" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${84 + 8 * i} ${46 - 6 * i}a${18 + 8 * i} ${18 + 8 * i} 0 0 1 0 ${28 + 12 * i}`} />
          ))}
        </g>
      )}
      {name === 'campaign' && (
        <g {...stroke}>
          {[44, 34, 24].map((r) => (
            <circle key={r} cx="60" cy="60" r={r} />
          ))}
          <circle cx="60" cy="60" r="12" />
          <path d="M60 8v18M60 94v18M8 60h18M94 60h18" />
        </g>
      )}
      {name === 'film' && (
        <g {...stroke}>
          <rect x="16" y="30" width="88" height="60" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <rect x={22 + 14 * i} y="34" width="6" height="6" />
              <rect x={22 + 14 * i} y="80" width="6" height="6" />
            </g>
          ))}
          <path d="M52 50v20l18-10z" />
        </g>
      )}
      {name === 'news' && (
        <g {...stroke}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path key={i} d={`M${22 + 9 * i} 22 L${42 + 9 * i} 60 L${22 + 9 * i} 98`} />
          ))}
          <path d="M100 22v76" />
        </g>
      )}
      {name === 'entertainment' && (
        <g {...stroke}>
          {[48, 38, 28, 18, 8].map((r) => (
            <circle key={r} cx="60" cy="60" r={r} />
          ))}
        </g>
      )}
      {name === 'sports' && (
        <g {...stroke}>
          <circle cx="60" cy="60" r="44" />
          <path d="M16 60h88M60 16v88" />
          <path d="M29 29c14 14 14 48 0 62M91 29c-14 14-14 48 0 62" />
        </g>
      )}
    </svg>
  )
}
