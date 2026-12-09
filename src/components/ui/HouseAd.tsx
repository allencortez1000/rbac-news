import { ArrowButton } from '@/components/ui/ArrowButton'
import { cx } from '@/lib/cx'

export interface HouseAdProps {
  /** "leaderboard" spans section pages; "mpu" is the article sidebar box. */
  size?: 'leaderboard' | 'mpu'
  className?: string
}

/** RBAC's own "Advertise with us" creative, shown in the ad slots. */
export function HouseAd({ size = 'leaderboard', className }: HouseAdProps) {
  const mpu = size === 'mpu'
  return (
    <aside
      aria-label="Advertise with RBAC"
      data-surface="night"
      className={cx(
        'relative flex flex-wrap items-center justify-between gap-4 border-l-[6px] border-rbac-red bg-night px-5 py-5 text-white',
        mpu ? 'max-w-[340px] flex-col items-start py-7' : 'min-h-[88px]',
        className,
      )}
    >
      <div>
        <p className="kicker text-night-soft">House ad</p>
        <p className={cx('headline mt-2 text-white', mpu ? 'text-[30px] leading-[1.02]' : 'text-[24px] leading-none md:text-[30px]')}>Your brand, on air and online.</p>
        {mpu && <p className="mt-3 text-[15px] leading-snug text-night-soft">Online radio, digital advertising, public relations and information campaigns from RBAC.</p>}
      </div>
      <ArrowButton href="/advertise" variant="light">
        Advertise with us
      </ArrowButton>
    </aside>
  )
}
