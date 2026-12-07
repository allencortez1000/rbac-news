import type { ReactNode } from 'react'

interface LegalPageProps {
  title: string
  /** "4 December 2026" */
  effective: string
  legalName: string
  children: ReactNode
}

/** The layout of the privacy policy and the terms of use. */
export function LegalPage({ title, effective, legalName, children }: LegalPageProps) {
  return (
    <div className="site-container py-10 md:py-14">
      <p className="kicker text-ink-soft">Legal</p>
      <h1 className="headline mt-3 text-[44px] leading-[0.95] text-ink md:text-[72px]">{title}</h1>
      <p className="meta mt-3 text-ink-soft">{`Effective ${effective} · ${legalName}`}</p>
      <div className="prose-editorial mt-10 [&_p:first-of-type::first-letter]:float-none [&_p:first-of-type::first-letter]:text-[inherit]">
        {children}
      </div>
    </div>
  )
}
