import type { Metadata } from 'next'
import Link from 'next/link'
import { listPrograms, readFeaturedProgram } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import { showFormValues } from '@/lib/admin/shows'
import { formatDateTime } from '@/lib/dates'
import { Gone } from '../../Gone'
import { DeleteShow } from '../DeleteShow'
import { ShowForm } from '../ShowForm'

export const metadata: Metadata = { title: 'Edit show' }

export default async function EditShowPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const [programs, featured] = await Promise.all([listPrograms(), readFeaturedProgram()])
  const entry = programs.find((p) => p.program._id === decodeURIComponent(id))
  if (!entry) return <Gone what="show" list="/admin/shows" listName="Shows" />
  const { program } = entry
  const featuredElsewhere = featured && featured !== program.slug ? (programs.find((p) => p.program.slug === featured)?.program.title ?? null) : null
  return (
    <>
      <Link href="/admin/shows" className="kicker text-ink-soft hover:text-ink">
        ← Shows
      </Link>
      <h1 className="headline mt-3 max-w-[24ch] text-[34px] leading-[1.02] md:text-[44px]">{program.title}</h1>
      <p className="mt-3 text-[15px] text-ink-soft">
        <a href={`/shows/${program.slug}`} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
          See its page ↗
        </a>
        {entry.savedAt && entry.savedBy && ` · Last saved ${formatDateTime(entry.savedAt)} by ${entry.savedBy}.`}
      </p>
      <ShowForm values={showFormValues(entry, featured)} featuredElsewhere={featuredElsewhere} />
      <DeleteShow id={program._id} title={program.title} episodes={program.episodes.length} />
    </>
  )
}
