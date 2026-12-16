'use client'

import { AnimatePresence, m } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cx } from '@/lib/cx'
import { SECTION_LABELS, type Section } from '@/lib/sections'
import type { ArticleSummary } from '@/lib/content/types'
import { useLiveNow } from '../live/liveStore'
import { StoryCard } from '../cards/StoryCard'
import { EASE } from '../motion/ease'
import { ArrowIcon } from '../ui/ArrowButton'
import { SocialIcon, socialLabel } from '../ui/SocialIcon'
import { ThemeToggle } from './ThemeToggle'

const NAV: { label: string; href: string; section?: Section }[] = [
  { label: 'News', href: '/news', section: 'news' },
  { label: 'Entertainment', href: '/entertainment', section: 'entertainment' },
  { label: 'Sports', href: '/sports', section: 'sports' },
  { label: 'Live', href: '/live' },
  { label: 'Shows', href: '/shows' },
]

const SECONDARY = [
  { label: 'Advertise', href: '/advertise' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
]

const openSearch = () => window.dispatchEvent(new CustomEvent('rbac:search'))

interface SiteHeaderProps {
  megaMenu: Record<Section, ArticleSummary[]>
  /** Shows is linked only once there are programmes. */
  hasShows: boolean
  /** The live the newsroom set in the admin, if any (see useLiveNow). */
  livePlatform: 'facebook' | 'youtube' | null
  /** The programme on air or next, by the schedule, for the status pill. */
  status?: HeaderStatus | null
  /** Email, phone and social accounts, for the phone menu. */
  contact?: { email: string; phone: string; socials: { platform: string; url: string }[] }
}

export interface HeaderStatus {
  state: 'on' | 'next'
  title: string
  href: string
  cover: string | null
  /** "12:00 PM–1:00 PM" while on air, "Mon 9:00 AM" when next. */
  when: string
}

function SearchGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

export function SiteHeader({ megaMenu, livePlatform, hasShows, status, contact }: SiteHeaderProps) {
  // Every section is in the menu, as in the classic design; Shows once there are programmes.
  const nav = NAV.filter((item) => item.href !== '/shows' || hasShows)
  // Where RBAC is live now (set in the admin, or found by a player on this page). Every live mark
  // follows it alone: off air there is no red dot, no Live pill and no Watch Live!.
  const live = useLiveNow(livePlatform)
  const isLive = Boolean(live)
  const pathname = usePathname() ?? '' // null only on a pages/ route (the 500 page), which has none of these
  const [scrolled, setScrolled] = useState(false)
  const [showFull, setShowFull] = useState(true)
  const [openSection, setOpenSection] = useState<Section | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const headerRef = useRef<HTMLElement>(null)
  const lastY = useRef(0)

  // Shrink the bar past 96px; on the way down show only the logo mark, on the way up the full logo.
  useEffect(() => {
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        const y = window.scrollY
        const delta = y - lastY.current
        const past = y > 96
        setScrolled(past)
        if (past) {
          if (delta < -4) setShowFull(true)
          else if (delta > 4) setShowFull(false)
        } else {
          setShowFull(true)
        }
        lastY.current = y
        ticking = false
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setOpenSection(null)
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (openSection) {
        const trigger = headerRef.current?.querySelector<HTMLElement>(`[data-section="${openSection}"]`)
        setOpenSection(null)
        trigger?.focus()
      }
      if (menuOpen) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openSection, menuOpen])

  useEffect(() => {
    document.documentElement.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [menuOpen])

  const scheduleClose = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpenSection(null), 140)
  }, [])
  const cancelClose = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
  }, [])

  // On a wide screen the logo shrinks to its mark while scrolling down. On a phone it stays whole:
  // the bar has room for it, and a lone mark left the middle of the bar empty.
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setWide(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  const markOnly = scrolled && !showFull && wide

  return (
    <header ref={headerRef} data-surface="night" className="sticky top-0 z-40 bg-night text-white" onMouseLeave={scheduleClose}>
      <div className={cx('flex items-stretch transition-[height] duration-300 ease-editorial', scrolled ? 'h-14 md:h-[58px]' : 'h-16 md:h-[66px]')}>
        <Link
          href="/"
          aria-label="RBAC News home"
          data-surface="red"
          className={cx(
            'relative flex shrink-0 items-center bg-rbac-red transition-[padding,width] duration-300 ease-editorial',
            markOnly ? 'w-16 justify-center px-0 md:w-[74px]' : 'px-3.5 min-[380px]:px-4 md:px-6',
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-mark-white.svg"
            alt=""
            width={27}
            height={28}
            fetchPriority="low"
            className={cx('absolute left-1/2 top-1/2 h-7 w-auto -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 md:h-8', markOnly ? 'opacity-100' : 'opacity-0')}
            aria-hidden={!markOnly}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-white.svg"
            alt="RBAC News"
            width={213}
            height={40}
            className={cx('h-6 w-auto transition-opacity duration-300 min-[380px]:h-7 md:h-[40px]', markOnly ? 'pointer-events-none opacity-0' : 'opacity-100', markOnly && 'absolute')}
          />
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex lg:items-stretch lg:pl-5">
          <ul className="flex items-stretch">
            {nav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + '/')
              const hasMenu = Boolean(item.section)
              return (
                <li key={item.href} className="flex" onMouseEnter={() => (item.section ? (cancelClose(), setOpenSection(item.section)) : scheduleClose())}>
                  <Link
                    href={item.href}
                    data-section={item.section}
                    aria-expanded={hasMenu ? openSection === item.section : undefined}
                    aria-haspopup={hasMenu ? 'true' : undefined}
                    aria-controls={hasMenu ? `mega-${item.section}` : undefined}
                    aria-current={active ? 'page' : undefined}
                    onFocus={() => {
                      cancelClose()
                      setOpenSection(item.section ?? null)
                    }}
                    onKeyDown={(e) => {
                      if (item.section && e.key === 'ArrowDown') {
                        e.preventDefault()
                        setOpenSection(item.section)
                        window.setTimeout(() => headerRef.current?.querySelector<HTMLElement>(`#mega-${item.section} a`)?.focus(), 30)
                      }
                    }}
                    className={cx(
                      'relative inline-flex min-h-11 items-center gap-1.5 px-3 text-[15px] transition-colors',
                      'after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-rbac-red after:transition-transform after:duration-300 after:ease-editorial',
                      active || openSection === item.section ? 'text-white after:scale-x-100' : 'text-white/80 after:scale-x-0 hover:text-white',
                    )}
                  >
                    {item.href === '/live' && isLive && <span className="live-dot mr-1" style={{ width: 8, height: 8 }} aria-hidden="true" />}
                    {item.label}
                    {hasMenu && (
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        aria-hidden="true"
                        className={cx('transition-transform duration-300', openSection === item.section && 'rotate-180')}
                      >
                        <path d="M5 6l7 6 7-6M5 13l7 6 7-6" />
                      </svg>
                    )}
                    {item.href === '/live' && isLive && <span className="sr-only"> (on air now)</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* The middle of the bar: a visible search field on wide screens. */}
        <div className="hidden min-w-0 flex-1 items-center justify-center px-6 xl:flex">
          <button
            type="button"
            onClick={openSearch}
            className="flex h-11 w-full max-w-[520px] items-center gap-3 rounded-[3px] border border-night-rule bg-night-raised px-4 text-left text-[15px] text-night-soft transition-colors hover:border-night-field hover:text-white"
          >
            <SearchGlyph size={18} />
            <span className="min-w-0 flex-1 truncate">Search news, shows and stories</span>
            <kbd className="mono shrink-0 rounded-[2px] border border-night-rule px-1.5 py-0.5 text-[11px] text-night-soft">Ctrl K</kbd>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5 pr-3 md:gap-3 md:pr-5 xl:ml-0">
          {/* LIVE NOW while RBAC is live; otherwise the programme on the radio now, or next, by the schedule. */}
          {(live || status) && (
            <Link
              href={live ? '/live' : status!.href}
              className="group hidden h-11 max-w-[300px] items-center gap-3 rounded-[3px] bg-night-raised py-1.5 pl-1.5 pr-3.5 transition-colors hover:bg-night-rule 2xl:flex"
            >
              {live ? (
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] bg-rbac-red">
                  <span className="live-dot !bg-white" style={{ width: 8, height: 8 }} aria-hidden="true" />
                </span>
              ) : status?.cover ? (
                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-[2px] bg-night">
                  <Image src={status.cover} alt="" fill sizes="32px" className="object-cover" />
                </span>
              ) : (
                <span className="h-8 w-8 shrink-0 rounded-[2px] bg-night" aria-hidden="true" />
              )}
              <span className="min-w-0 leading-tight">
                <span className="kicker flex items-center gap-1.5 !text-[10px] text-night-soft">
                  {live && <span className="live-dot" style={{ width: 6, height: 6 }} aria-hidden="true" />}
                  {live ? `Live now on ${live === 'facebook' ? 'Facebook' : 'YouTube'}` : status?.state === 'on' ? `On air · ${status.when}` : `Up next · ${status?.when}`}
                </span>
                <span className="block truncate text-[14px] font-medium text-white group-hover:underline">{live ? 'RBAC News Live' : status?.title}</span>
              </span>
            </Link>
          )}
          {isLive && (
            <Link href="/live" aria-label="Watch live: on air now" className="flex h-11 items-center lg:hidden">
              <span className="inline-flex h-9 items-center gap-2 rounded-full border-2 border-rbac-red px-3 text-[14px] font-semibold text-white">
                <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                Live
              </span>
            </Link>
          )}
          <button type="button" onClick={openSearch} aria-label="Search (Ctrl+K)" className="grid h-11 w-11 place-items-center text-white/85 transition-colors hover:text-white max-[359px]:hidden xl:hidden">
            <SearchGlyph />
          </button>
          <ThemeToggle className="grid h-11 w-11 place-items-center text-white/85 transition-colors hover:text-white max-[359px]:hidden" />
          <Link href="/advertise" className="btn-arrow btn-light hidden sm:inline-flex">
            <span>Advertise</span>
            <span className="btn-arrow-box">
              <ArrowIcon />
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="btn-arrow btn-light max-sm:!p-[7px] lg:hidden"
          >
            <span aria-hidden="true" className="hidden sm:inline">
              Menu
            </span>
            <span className="btn-arrow-box" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                {[0, 5, 10].flatMap((y) => [0, 5, 10].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" />))}
              </svg>
            </span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {openSection && (
          <m.div
            key={openSection}
            id={`mega-${openSection}`}
            role="region"
            aria-label={`${SECTION_LABELS[openSection]} latest stories`}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            onBlur={(e) => {
              const next = e.relatedTarget
              const toTrigger = next instanceof Element && next.closest('[data-section]')?.getAttribute('data-section') === openSection
              if (!e.currentTarget.contains(next) && !toTrigger) scheduleClose()
            }}
            className="absolute inset-x-0 top-full hidden border-t border-night-rule bg-night shadow-[0_32px_64px_-24px_rgba(0,0,0,0.5)] lg:block"
          >
            <div className="grid grid-cols-12">
              <div className="col-span-3 flex flex-col justify-between border-r border-night-rule px-6 py-8">
                <p className="headline text-[56px] leading-[0.95] text-white">{SECTION_LABELS[openSection]}</p>
                <Link href={`/${openSection}`} className="btn-arrow btn-light mt-8 self-start">
                  <span>All {SECTION_LABELS[openSection].toLowerCase()}</span>
                  <span className="btn-arrow-box">
                    <ArrowIcon />
                  </span>
                </Link>
              </div>
              <ul className="col-span-9 grid grid-cols-3">
                {!megaMenu[openSection]?.length && (
                  <li className="col-span-3 flex items-center px-6 py-8">
                    <p className="text-[17px] text-night-soft">No {SECTION_LABELS[openSection].toLowerCase()} stories yet. They appear here as soon as they are published.</p>
                  </li>
                )}
                {megaMenu[openSection]?.slice(0, 3).map((article, i) => (
                  <m.li
                    key={article._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 * i, duration: 0.3, ease: EASE }}
                    className="border-r border-night-rule px-6 py-4 last:border-r-0"
                  >
                    <StoryCard article={article} variant="compact" hideDek tone="dark" />
                  </m.li>
                ))}
              </ul>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menuOpen && (
          <m.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            data-surface="night"
            className="fixed inset-0 z-50 flex flex-col bg-night text-white lg:hidden"
          >
            <div className="flex h-16 items-stretch justify-between">
              <span className="flex w-16 items-center justify-center bg-rbac-red">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/logo-mark-white.svg" alt="RBAC" className="h-7 w-auto" />
              </span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="mr-2 grid h-11 w-11 place-items-center self-center text-white" autoFocus>
                <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <nav aria-label="Mobile" className="site-container flex-1 overflow-y-auto pb-10 pt-4">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  openSearch()
                }}
                className="mb-4 flex h-12 w-full items-center gap-3 rounded-[3px] border border-night-rule bg-night-raised px-4 text-left text-[16px] text-night-soft"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                Search news, shows and stories
              </button>
              <ul>
                {nav.map((item, i) => (
                  <m.li
                    key={item.href}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + 0.06 * i, duration: 0.4, ease: EASE }}
                    className="border-b border-night-rule"
                  >
                    <Link href={item.href} className="headline flex min-h-16 items-center text-[44px] leading-none text-white">
                      {item.href === '/live' && isLive && <span className="live-dot mr-3" aria-hidden="true" />}
                      {item.label}
                    </Link>
                  </m.li>
                ))}
              </ul>
              <ul className="mt-6 grid grid-cols-2 gap-x-6">
                {SECONDARY.map((item, i) => (
                  <m.li key={item.href} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + 0.05 * i, duration: 0.35, ease: EASE }}>
                    <Link href={item.href} className="flex min-h-12 items-center text-[17px] text-white/85">
                      {item.label}
                    </Link>
                  </m.li>
                ))}
              </ul>
              <ThemeToggle labelled className="mt-6 flex h-12 w-full items-center gap-3 rounded-[3px] border border-night-rule bg-night-raised px-4 text-left text-[16px] text-white" />
              {(isLive || status) && (
              <div className="mt-8 space-y-4 border-t border-night-rule pt-6">
                {isLive && (
                  <Link href="/live" className="flex w-fit min-h-12 items-center gap-2.5 rounded-full border-[3px] border-rbac-red px-6 text-[16px] font-semibold text-white">
                    <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                    Watch Live!
                  </Link>
                )}
                {status && (
                  <Link href={status.href} className="flex items-center gap-3">
                    {status.cover && (
                      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[2px] bg-night-raised">
                        <Image src={status.cover} alt="" fill sizes="40px" className="object-cover" />
                      </span>
                    )}
                    <span className="min-w-0 leading-tight">
                      <span className="kicker block !text-[10px] text-night-soft">{status.state === 'on' ? `On air · ${status.when}` : `Up next · ${status.when}`}</span>
                      <span className="block truncate text-[16px] font-medium text-white">{status.title}</span>
                    </span>
                  </Link>
                )}
              </div>
              )}
              {contact && (
                <div className="mt-8 border-t border-night-rule pt-6">
                  <p className="kicker text-night-soft">Contact</p>
                  <a href={`mailto:${contact.email}`} className="mt-2 flex min-h-11 items-center break-all text-[16px] text-white">
                    {contact.email}
                  </a>
                  <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className="mono flex min-h-11 items-center text-[16px] text-white">
                    {contact.phone}
                  </a>
                  {contact.socials.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2" aria-label="RBAC News on social media">
                      {contact.socials.map((social) => (
                        <li key={social.url}>
                          <a
                            href={social.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={socialLabel(social.platform)}
                            className="grid h-11 w-11 place-items-center rounded-[3px] bg-night-raised text-white transition-colors hover:bg-rbac-red"
                          >
                            <SocialIcon platform={social.platform} size={18} />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <Link href="/advertise" className="btn-arrow btn-light mt-8">
                <span>Advertise with RBAC</span>
                <span className="btn-arrow-box">
                  <ArrowIcon />
                </span>
              </Link>
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </header>
  )
}
