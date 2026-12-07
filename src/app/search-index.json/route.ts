import { NextResponse } from 'next/server'
import { getSearchIndex } from '@/lib/content'

export const revalidate = 300

/** Every article as a small record, for the client-side search (Fuse.js). */
export async function GET() {
  return NextResponse.json(await getSearchIndex())
}
