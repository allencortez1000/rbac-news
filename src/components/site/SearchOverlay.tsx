'use client'

import { AnimatePresence, m } from 'motion/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { cx } from '@/lib/cx'
import { SECTION_LABELS } from '@/lib/sections'
import { EASE } from '../motion/ease'
import { groupBySection, useSearchIndex } from './useSearchIndex'

/** Quick search: Ctrl/⌘+K or the header button. */
export function SearchOverlay({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocus = useRef<Element | null>(null)
  const router = useRouter()
  const { ready, search } = useSearchIndex(open)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        returnFocus.current = document.activeElement
        setOpen((o) => !o)
      } else if (e.key === 'Escape' && open) {
        setOpen(false)
      }
    }
    const onOpen = () => {
      returnFocus.current = document.activeElement
      setOpen(true)
    }
    document.addEventListener('keydown', onKey)
    window.addEventListener('rbac:search', onOpen)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('rbac:search', onOpen)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
      window.setTimeout(() => inputRef.current?.focus(), 20)
      document.documentElement.style.overflow = 'hidden'
    } else {
      document.documentElement.style.overflow = ''
      setQuery('')
      setActive(0)
      ;(returnFocus.current as HTMLElement | null)?.focus?.()
    }
  }, [open])

  const results = open ? search(query) : []
  const groups = groupBySection(results)
  const flat = groups.flatMap((g) => g.items)

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="search"
          role="dialog"
          aria-modal="true"
          aria-label="Search RBAC News"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="fixed inset-0 z-[60] bg-night/70 p-4 pt-[8vh] backdrop-blur-[3px] md:p-10 md:pt-[10vh]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false)
          }}
        >
          <m.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="mx-auto max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-[4px] bg-paper-raised shadow-[0_32px_80px_-24px_rgba(0,0,0,0.6)]"
          >
            {/* The whole row shows focus: a red rule under it and a red glyph. The input itself draws no outline. */}
            <div className="group flex items-center gap-3 border-b-2 border-rule px-5 transition-colors focus-within:border-rbac-red">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-ink-soft transition-colors group-focus-within:text-rbac-red">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive((i) => Math.min(flat.length - 1, i + 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((i) => Math.max(0, i - 1))
                  } else if (e.key === 'Enter') {
                    const hit = flat[active]
                    if (hit) {
                      setOpen(false)
                      router.push(hit.href)
                    } else if (query.trim()) {
                      setOpen(false)
                      router.push(`/search?q=${encodeURIComponent(query.trim())}`)
                    }
                  }
                }}
                placeholder="Search news, shows and stories"
                aria-label="Search"
                aria-controls="search-results"
                aria-activedescendant={flat[active] ? `sr-${flat[active].id}` : undefined}
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                autoComplete="off"
                className="h-16 min-w-0 flex-1 bg-transparent text-[19px] tracking-[-0.01em] text-ink !outline-none placeholder:text-field [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-11 shrink-0 place-items-center px-1 text-ink-soft hover:text-ink"
                aria-label="Close search"
              >
                <kbd className="mono rounded-[2px] border border-rule bg-paper px-1.5 py-0.5 text-[11px] uppercase tracking-[0.08em]">Esc</kbd>
              </button>
            </div>
            <div id="search-results" role="listbox" aria-label="Results" className="max-h-[65vh] overflow-y-auto px-2 py-2">
              {!ready && <p className="meta px-3 py-6 text-ink-soft">Loading index…</p>}
              {ready && !flat.length && <p className="px-3 py-6 text-[15px] text-ink-soft">No stories match “{query}”.</p>}
              {groups.map((group) => (
                <div key={group.section} className="py-2">
                  <p className="kicker px-3 py-1 text-ink-soft">{SECTION_LABELS[group.section]}</p>
                  <ul>
                    {group.items.map((item) => {
                      const i = flat.indexOf(item)
                      const selected = i === active
                      return (
                        <li key={item.id} id={`sr-${item.id}`} role="option" aria-selected={selected}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            onMouseEnter={() => setActive(i)}
                            className={cx('block px-3 py-2.5 transition-colors', selected ? 'bg-paper' : 'hover:bg-paper')}
                          >
                            {item.kicker.toLowerCase() !== SECTION_LABELS[group.section].toLowerCase() && <span className="meta text-ink-soft">{item.kicker}</span>}
                            <span className="headline mt-0.5 block text-[20px] leading-tight text-ink">{item.title}</span>
                            <span className="mt-0.5 hidden text-[14px] text-ink-soft md:block">{item.dek}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
              {ready && query.trim() && (
                <Link
                  href={`/search?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setOpen(false)}
                  className="meta mt-2 block border-t border-rule px-3 py-4 text-ink-soft hover:text-ink"
                >
                  Open full search for “{query.trim()}” →
                </Link>
              )}
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
