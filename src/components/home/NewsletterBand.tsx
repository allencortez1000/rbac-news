import { NewsletterForm } from './NewsletterForm'

/** The closing red-and-night band with the daily-briefing signup. */
export function NewsletterBand() {
  return (
    <section aria-labelledby="newsletter-title" className="grid grid-cols-1 lg:grid-cols-12">
      <div
        data-surface="red"
        className="relative min-h-[420px] overflow-hidden bg-rbac-red px-5 pb-56 pt-10 text-white md:px-8 md:pt-14 lg:col-span-5 lg:min-h-[760px] lg:pb-14"
      >
        <p className="kicker text-white">{'// The daily briefing'}</p>
        <h2 id="newsletter-title" className="headline relative z-10 mt-4 text-[44px] leading-[0.95] md:text-[64px]">
          Every morning’s headlines, before the jeepney ride.
        </h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-mark-white.svg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute -bottom-24 -left-10 w-[340px] max-w-none opacity-95 md:w-[440px] lg:-bottom-28 lg:w-[520px]"
        />
      </div>
      <div data-surface="night" className="bg-night px-5 py-12 text-white md:px-10 md:py-16 lg:col-span-7 lg:flex lg:flex-col lg:justify-center lg:px-[12%]">
        <p className="mb-8 text-[16px] text-night-soft">Sign up and we will send the five stories to know, Monday to Saturday at 6 AM.</p>
        <NewsletterForm source="home" tone="dark" />
      </div>
    </section>
  )
}
