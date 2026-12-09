import Image from 'next/image'
import { Reveal } from '@/components/motion/Reveal'
import { ArrowButton } from '@/components/ui/ArrowButton'
import type { SiteSettings } from '@/lib/content/types'

/** The call to advertisers: the company's services, in its own words from the official site. */
export function AdvertiseBand({ site }: { site: SiteSettings }) {
  return (
    <section aria-labelledby="advertise-band-title" className="bg-paper py-20 md:py-32">
      <div className="site-container text-center">
        <p className="kicker text-ink-soft">{'// Advertise with RBAC'}</p>
        <h2 id="advertise-band-title" className="headline mx-auto mt-5 max-w-4xl text-[40px] leading-[0.98] text-ink md:text-[64px]">
          Our services.
        </h2>
        <p className="lead-text mx-auto mt-6 max-w-xl text-ink-soft">{site.promise}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ArrowButton href="/advertise#inquiry" variant="dark">
            Message us
          </ArrowButton>
          <ArrowButton href="/advertise" variant="white">
            See our services
          </ArrowButton>
        </div>
      </div>
      <ul className="site-container mt-14 grid grid-cols-1 md:mt-20 md:grid-cols-3">
        {site.services.cards.map((service, i) => (
          <Reveal key={service.title} as="li" index={i} className="-mt-px flex flex-col border border-rule p-6 first:mt-0 md:-ml-px md:mt-0 md:first:ml-0">
            <h3 className="text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink">{service.title}</h3>
            <div className="relative my-6 aspect-[4/3] w-full overflow-hidden bg-night">
              <Image src={service.image.url} alt={service.image.alt} fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
            </div>
            <p className="mt-auto text-[16px] leading-snug text-ink-soft">{service.text}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}
