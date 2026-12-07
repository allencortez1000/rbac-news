import type { ReactNode } from 'react'
import { InquiryForm } from './InquiryForm'

interface InquirySectionProps {
  /** Id of the section title, for aria-labelledby. */
  id: string
  /** Kicker, printed as "// label". */
  label: string
  title: string
  intro: ReactNode
  kind: 'advertise' | 'contact'
}

/** A red title panel with the RBAC mark beside a night panel holding the inquiry form. */
export function InquirySection({ id, label, title, intro, kind }: InquirySectionProps) {
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 lg:grid-cols-12">
      <div
        data-surface="red"
        className="relative min-h-[420px] overflow-hidden bg-rbac-red px-5 pb-56 pt-10 text-white md:px-8 md:pt-14 lg:col-span-5 lg:min-h-[760px] lg:pb-14"
      >
        <p className="kicker text-white">{`// ${label}`}</p>
        <h2 id={id} className="headline relative z-10 mt-4 text-[44px] leading-[0.95] md:text-[64px]">
          {title}
        </h2>
        {/* A decorative SVG at a fixed size: next/image would add nothing. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-mark-white.svg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute -bottom-24 -left-10 w-[340px] max-w-none opacity-95 md:w-[440px] lg:-bottom-28 lg:w-[520px]"
        />
      </div>
      <div
        data-surface="night"
        className="bg-night px-5 py-12 text-white md:px-10 md:py-16 lg:col-span-7 lg:flex lg:flex-col lg:justify-center lg:px-[12%]"
      >
        <p className="mb-8 text-[16px] text-night-soft">{intro}</p>
        <InquiryForm kind={kind} tone="dark" />
      </div>
    </section>
  )
}
