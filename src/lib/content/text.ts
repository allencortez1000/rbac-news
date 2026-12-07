import type { BodyBlock } from './types'

/** Plain text of a Portable Text body, blocks and custom objects alike. */
export function plainText(body: BodyBlock[] | undefined): string {
  if (!body) return ''
  return body
    .map((b) => {
      if (b._type === 'block' && Array.isArray(b.children)) return (b.children as { text?: string }[]).map((c) => c.text ?? '').join('')
      if (b._type === 'pullquote') return String(b.text ?? '')
      return ''
    })
    .join('\n')
}

/** Reading time in minutes at 200 words a minute, at least one. */
export function readingMinutes(body: BodyBlock[] | undefined): number {
  const words = plainText(body).split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}
