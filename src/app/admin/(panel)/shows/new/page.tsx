import type { Metadata } from 'next'
import Link from 'next/link'
import { listPrograms, readFeaturedProgram } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import { showFormValues } from '@/lib/admin/shows'
import { ShowForm } from '../ShowForm'

export const metadata: Metadata = { title: 'Add a show' }

export default async function NewShowPage() {
  await requireAdmin()
  const [programs, featured] = await Promise.all([listPrograms(), readFeaturedProgram()])
  const featuredTitle = programs.find((p) => p.program.slug === featured)?.program.title ?? null
  return (
    <>
      <Link href="/admin/shows" className="kicker text-ink-soft hover:text-ink">
        ← Shows
      </Link>
      <h1 className="headline mt-3 text-[40px] leading-[1] md:text-[52px]">Add a show</h1>
      <ShowForm values={showFormValues(null, featured)} featuredElsewhere={featuredTitle} />
    </>
  )
}
