'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { StoryMeta } from '@/components/cards/StoryCard'
import { cx } from '@/lib/cx'
import { objectPosition } from '@/lib/image-loader'
import type { ArticleSummary } from '@/lib/content/types'

interface FeatureRailProps {
  items: ArticleSummary[]
  ariaLabel?: string
}

interface DragState {
  x: number
  left: number
  moved: boolean
}

/** A horizontal, snap-scrolling rail of long-form features, draggable with the mouse, with arrow buttons below. */
export function FeatureRail({ items, ariaLabel = 'Documentaries and features' }: FeatureRailProps) {
  const railRef = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const drag = useRef<DragState | null>(null)

  const updateEdges = useCallback(() => {
    const rail = railRef.current
    if (rail) setEdges({ start: rail.scrollLeft <= 4, end: rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    updateEdges()
    const rail = railRef.current
    rail?.addEventListener('scroll', updateEdges, { passive: true })
    window.addEventListener('resize', updateEdges)
    return () => {
      rail?.removeEventListener('scroll', updateEdges)
      window.removeEventListener('resize', updateEdges)
    }
  }, [updateEdges])

  // Snapping is switched off while dragging; the drag state outlives the pointerup by one tick so
  // the click that ends a drag can still be cancelled.
  const endDrag = () => {
    if (!railRef.current) return
    railRef.current.style.scrollSnapType = ''
    window.setTimeout(() => (drag.current = null), 0)
  }

  const scrollByPage = (direction: -1 | 1) => {
    const rail = railRef.current
    if (rail) rail.scrollBy({ left: direction * Math.round(rail.clientWidth * 0.8), behavior: 'smooth' })
  }

  return (
    <div className="relative border-y border-night-rule">
      <ul
        ref={railRef}
        aria-label={ariaLabel}
        className="rail flex cursor-grab overflow-x-auto active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || !railRef.current) return
          drag.current = { x: e.clientX, left: railRef.current.scrollLeft, moved: false }
          railRef.current.style.scrollSnapType = 'none'
        }}
        onPointerMove={(e) => {
          if (!drag.current || !railRef.current) return
          const dx = e.clientX - drag.current.x
          if (Math.abs(dx) > 4) drag.current.moved = true
          railRef.current.scrollLeft = drag.current.left - dx
        }}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
      >
        {items.map((item) => {
          const image = item.heroImage
          return (
            <li key={item._id} className="group relative w-[82vw] shrink-0 border-r border-night-rule sm:w-[360px] lg:w-[25vw] lg:min-w-[340px]">
              <Link href={`/${item.section}/${item.slug}`} prefetch={false} className="flex h-full flex-col p-5 md:p-6" draggable={false}>
                <h3 className="headline text-[24px] leading-[1.05] text-white md:text-[26px]">
                  <span className="underline-draw">{item.title}</span>
                </h3>
                <div className="media-zoom relative my-8 aspect-[4/3] overflow-hidden bg-night-raised">
                  {image?.url && (
                    <Image
                      src={image.url}
                      alt={image.alt}
                      fill
                      sizes="(min-width: 1024px) 25vw, 82vw"
                      className="object-cover grayscale-[35%] transition-[filter] duration-500 group-hover:grayscale-0"
                      style={{ objectPosition: objectPosition(image as { hotspot?: { x: number; y: number } }) }}
                      draggable={false}
                    />
                  )}
                </div>
                <p className="text-[15.5px] leading-snug text-night-soft">{item.dek}</p>
                <StoryMeta article={item} tone="dark" className="mt-3" />
                <p className="mt-5 text-[15px] font-semibold text-white">Watch the feature</p>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="flex border-t border-night-rule">
        {(['prev', 'next'] as const).map((direction) => {
          const atEdge = direction === 'prev' ? edges.start : edges.end
          return (
            <button
              key={direction}
              type="button"
              onClick={() => scrollByPage(direction === 'prev' ? -1 : 1)}
              disabled={atEdge}
              aria-label={direction === 'prev' ? 'Scroll features left' : 'Scroll features right'}
              className={cx(
                'grid h-14 w-14 place-items-center border-r border-night-rule text-white transition-colors hover:bg-night-raised',
                atEdge && 'text-night-rule hover:bg-transparent',
              )}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className={direction === 'prev' ? 'rotate-180' : ''}>
                <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )
        })}
      </div>
    </div>
  )
}
