import { Reveal } from '@/components/motion/Reveal'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { Illustration, type IllustrationName } from '@/components/ui/Illustration'

const SERVICES: { title: string; illustration: IllustrationName; text: string }[] = [
  { title: 'Radio advertising', illustration: 'broadcast', text: 'Spots, segment sponsorships and live reads across six daily programs on RBAC Radio.' },
  { title: 'Digital advertising', illustration: 'digital', text: 'House-ad placements, sponsored stories and social campaigns on rbacnews.com and our channels.' },
  { title: 'PR and campaigns', illustration: 'pr', text: 'Public relations, media support and corporate or government information campaigns.' },
]

/** The call to advertisers: a headline, the media-kit and packages buttons, and the three services. */
export function AdvertiseBand() {
  return (
    <section aria-labelledby="advertise-band-title" className="bg-paper py-20 md:py-32">
      <div className="site-container text-center">
        <p className="kicker text-ink-soft">{'// Advertise with RBAC'}</p>
        <h2 id="advertise-band-title" className="headline mx-auto mt-5 max-w-4xl text-[40px] leading-[0.98] text-ink md:text-[64px]">
          Reach Zambales and Bataan where they already listen.
        </h2>
        <p className="lead-text mx-auto mt-6 max-w-xl text-ink-soft">We help businesses, organizations and communities grow through storytelling and advertising.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ArrowButton href="/advertise?kit=1#inquiry" variant="dark">
            Get a media kit
          </ArrowButton>
          <ArrowButton href="/advertise" variant="white">
            See packages
          </ArrowButton>
        </div>
      </div>
      <ul className="site-container mt-14 grid grid-cols-1 md:mt-20 md:grid-cols-3">
        {SERVICES.map((service, i) => (
          <Reveal
            key={service.title}
            as="li"
            index={i}
            className="-mt-px flex flex-col border border-rule p-6 first:mt-0 md:-ml-px md:mt-0 md:min-h-[400px] md:first:ml-0"
          >
            <h3 className="text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink">{service.title}</h3>
            <Illustration name={service.illustration} size={112} className="mx-auto my-10" />
            <p className="mt-auto text-[16px] leading-snug text-ink-soft">{service.text}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}
