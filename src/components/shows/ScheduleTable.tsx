import Link from 'next/link'
import type { ProgramSummary } from '@/lib/content/types'
import { cx } from '@/lib/cx'
import { formatClock } from '@/lib/dates'
import { currentTime } from '@/lib/now'
import { manilaClock } from '@/lib/schedule'
import { DAY_KEYS } from '@/lib/sections'
import { dayShort } from './format'

interface ScheduleTableProps {
  programs: ProgramSummary[]
  tone?: 'light' | 'dark'
  /** The moment whose day and slot are highlighted; now by default. */
  at?: Date
  /** RBAC is live: only then is the slot of the moment marked on air (the head's review, R8). */
  live?: boolean
  className?: string
}

/** The week's schedule: one column per day, today's column highlighted, and the slot on air while RBAC is live. */
export function ScheduleTable({ programs, tone = 'light', at = currentTime(), live = false, className }: ScheduleTableProps) {
  const dark = tone === 'dark'
  const soft = dark ? 'text-night-soft' : 'text-ink-soft'
  const strong = dark ? 'text-white' : 'text-rbac-red-deep'
  const { day: today, time } = manilaClock(at)
  const days = DAY_KEYS.map((day) => ({
    day,
    slots: programs
      .flatMap((program) => program.schedule.filter((slot) => slot.day === day).map((slot) => ({ program, slot })))
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start)),
  }))
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className={cx('w-full min-w-[640px] border-collapse text-left text-[15px]', dark ? 'text-white' : 'text-ink')}>
        <caption className="sr-only">Weekly radio schedule, Philippine time</caption>
        <thead>
          <tr className={cx('border-b', dark ? 'border-night-rule' : 'border-rule')}>
            {days.map(({ day }) => (
              <th key={day} scope="col" className={cx('kicker py-3 pr-4 font-semibold', day === today ? strong : soft)}>
                {dayShort(day)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="align-top">
            {days.map(({ day, slots }) => (
              <td key={day} className={cx('py-3 pr-4', dark ? 'border-night-rule' : 'border-rule')}>
                {slots.length ? (
                  <ul className={cx('divide-y', dark ? 'divide-night-rule' : 'divide-rule')}>
                    {slots.map(({ program, slot }) => {
                      const current = live && day === today && slot.start <= time && time < slot.end
                      return (
                        <li key={`${program.slug}-${slot.start}`} className="py-2.5" aria-current={current ? 'time' : undefined}>
                          <p className={cx('mono flex items-center gap-1.5 text-[12px]', current ? strong : soft)}>
                            {current && <span className="live-dot" style={{ width: 6, height: 6 }} aria-hidden="true" />}
                            {formatClock(slot.start)}–{formatClock(slot.end)}
                            {current && <span className="sr-only"> (on air now)</span>}
                          </p>
                          <Link href={`/shows/${program.slug}`} className="headline mt-0.5 block text-[18px] leading-tight">
                            <span className="underline-draw">{program.title}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className={cx('meta py-2.5', soft)}>Off air</p>
                )}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
