const ICONS: Record<string, { label: string; path: string }> = {
  facebook: { label: 'Facebook', path: 'M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.5-1.5h1.4V5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8V11H8v3h2.5v7h3z' },
  instagram: {
    label: 'Instagram',
    path: 'M12 7.3a4.7 4.7 0 100 9.4 4.7 4.7 0 000-9.4zm0 7.7a3 3 0 110-6 3 3 0 010 6zm5-8.9a1.1 1.1 0 11-2.2 0 1.1 1.1 0 012.2 0zM12 3c-2.4 0-2.7 0-3.7.1-2.6.1-4.1 1.6-4.2 4.2C4 8.3 4 8.6 4 11v2c0 2.4 0 2.7.1 3.7.1 2.6 1.6 4.1 4.2 4.2 1 .1 1.3.1 3.7.1s2.7 0 3.7-.1c2.6-.1 4.1-1.6 4.2-4.2.1-1 .1-1.3.1-3.7v-2c0-2.4 0-2.7-.1-3.7-.1-2.6-1.6-4.1-4.2-4.2C14.7 3 14.4 3 12 3zm0 1.7c2.4 0 2.6 0 3.6.1 1.8.1 2.6.9 2.7 2.7.1 1 .1 1.2.1 3.6v1.9c0 2.4 0 2.6-.1 3.6-.1 1.8-.9 2.6-2.7 2.7-1 .1-1.2.1-3.6.1s-2.6 0-3.6-.1c-1.8-.1-2.6-.9-2.7-2.7-.1-1-.1-1.2-.1-3.6v-1.9c0-2.4 0-2.6.1-3.6.1-1.8.9-2.6 2.7-2.7 1-.1 1.2-.1 3.6-.1z',
  },
  tiktok: { label: 'TikTok', path: 'M16.6 5.8c-.9-.6-1.5-1.5-1.7-2.6h-3v12.2a2.6 2.6 0 11-1.8-2.5V9.8a5.6 5.6 0 104.8 5.6V9.2c1.2.9 2.6 1.3 4.1 1.3V7.5c-.9 0-1.7-.3-2.4-.7v-1z' },
  x: { label: 'X', path: 'M17.5 3h3l-6.8 7.8L21.8 21h-6.3l-4.9-6.4L5 21H2l7.3-8.3L1.7 3h6.4l4.4 5.9L17.5 3zm-1.1 16.2h1.7L6.9 4.7H5.1l11.3 14.5z' },
  linkedin: { label: 'LinkedIn', path: 'M6.9 8.8H3.5V21h3.4V8.8zM5.2 3.5a2 2 0 100 4 2 2 0 000-4zM20.5 21v-6.7c0-3.6-.8-6.3-4.9-6.3-2 0-3.3 1.1-3.9 2.1V8.8H8.4V21h3.4v-6c0-1.6.3-3.1 2.3-3.1s2 1.8 2 3.2V21h3.4z' },
  youtube: {
    label: 'YouTube',
    path: 'M22.5 7.2a2.8 2.8 0 00-2-2C18.9 4.8 12 4.8 12 4.8s-6.9 0-8.5.4a2.8 2.8 0 00-2 2C1 8.8 1 12 1 12s0 3.2.5 4.8a2.8 2.8 0 002 2c1.6.4 8.5.4 8.5.4s6.9 0 8.5-.4a2.8 2.8 0 002-2c.5-1.6.5-4.8.5-4.8s0-3.2-.5-4.8zM9.8 15.1V8.9l5.8 3.1-5.8 3.1z',
  },
}

const key = (platform: string) => platform.trim().toLowerCase().replace(/^twitter$/, 'x')

/** Display name of a social platform: "x" → "X", "youtube" → "YouTube". */
export function socialLabel(platform: string): string {
  return ICONS[key(platform)]?.label ?? platform
}

export function SocialIcon({ platform, size = 20 }: { platform: string; size?: number }) {
  const icon = ICONS[key(platform)]
  if (!icon) return null
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={icon.path} />
    </svg>
  )
}
