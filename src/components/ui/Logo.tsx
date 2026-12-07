const FILES = {
  full: { src: '/brand/logo.svg', alt: 'RBAC News', ratio: 3272 / 613 },
  white: { src: '/brand/logo-white.svg', alt: 'RBAC News', ratio: 3272 / 613 },
  mark: { src: '/brand/logo-mark.svg', alt: 'RBAC', ratio: 578 / 610 },
  'mark-white': { src: '/brand/logo-mark-white.svg', alt: 'RBAC', ratio: 578 / 610 },
} as const

interface LogoProps {
  /** "full" and "mark" for light backgrounds, the "white" ones for dark and red. */
  variant?: keyof typeof FILES
  /** Height in pixels. The brand minimums are 40 for the full logo and 28 for the mark. */
  height?: number
  className?: string
  loading?: 'lazy'
}

/** The RBAC News logo or its chevron mark, at an exact height. */
export function Logo({ variant = 'full', height = 40, className, loading }: LogoProps) {
  const file = FILES[variant]
  const width = Math.round(height * file.ratio)
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={file.src}
      alt={file.alt}
      width={width}
      height={height}
      className={className ? `block select-none ${className}` : 'block select-none'}
      style={{ height, width }}
      draggable={false}
      loading={loading}
    />
  )
}
