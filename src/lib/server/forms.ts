/**
 * Shared by /api/subscribe and /api/inquiry: validation, storage, and email. Sign-ups and
 * inquiries are kept in Sanity when it can write (SANITY_API_WRITE_TOKEN), otherwise in the
 * Supabase project (the tables subscribers and inquiries). Server only. Both endpoints answer
 * { ok: boolean, error?: string }.
 */
import { createHash, randomUUID } from 'node:crypto'
import { createClient } from 'next-sanity'
import { supabase, usingSupabase } from '@/lib/supabase/server'
import { apiVersion, dataset, projectId } from '@/sanity/env'

// The same checks the forms make in the browser.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** The request body as a plain object, or null when it is not JSON. */
export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** A trimmed string field, cut to a sensible length. */
export function field(body: Record<string, unknown>, name: string, max: number): string {
  const value = body[name]
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** A Sanity client that can write, or null when the project or the write token is not set. */
function writeClient() {
  const token = process.env.SANITY_API_WRITE_TOKEN
  if (!projectId || !token) return null
  return createClient({ projectId, dataset, apiVersion, token, useCdn: false })
}

export const canStore = () => Boolean(projectId && process.env.SANITY_API_WRITE_TOKEN) || usingSupabase()
export const canEmail = () => Boolean(process.env.RESEND_API_KEY)

/**
 * Subscribers and inquiries hold personal details. In Sanity their document IDs carry a dot
 * ("subscriber.…", "inquiry.…"), which keeps them out of unauthenticated reads even in a
 * public dataset; the Studio, being signed in, still lists them. In Supabase only the site's
 * server can read or write their tables (row level security, supabase/migrations).
 *
 * An address that has already signed up is kept as it was.
 */
export async function storeSubscriber(email: string, source: string, createdAt: string): Promise<boolean> {
  const client = writeClient()
  if (client) {
    const id = `subscriber.${createHash('sha256').update(email).digest('hex').slice(0, 32)}`
    await client.createIfNotExists({ _id: id, _type: 'subscriber', email, createdAt, source })
    return true
  }
  if (!usingSupabase()) return false
  const { error } = await supabase('fresh')
    .from('subscribers')
    .upsert({ email: email.toLowerCase(), source, created_at: createdAt }, { onConflict: 'email', ignoreDuplicates: true })
  if (error) throw new Error(`Supabase, keeping the sign-up: ${error.message}`)
  return true
}

export interface Inquiry {
  kind: 'advertise' | 'contact'
  name: string
  company: string
  email: string
  phone: string
  budget: string
  message: string
  createdAt: string
}

export async function storeInquiry(inquiry: Inquiry): Promise<boolean> {
  const client = writeClient()
  if (client) {
    await client.create({ _id: `inquiry.${randomUUID()}`, _type: 'inquiry', ...inquiry, status: 'new' })
    return true
  }
  if (!usingSupabase()) return false
  const { createdAt, ...details } = inquiry
  const { error } = await supabase('fresh').from('inquiries').insert({ ...details, created_at: createdAt, status: 'new' })
  if (error) throw new Error(`Supabase, keeping the inquiry: ${error.message}`)
  return true
}

/** Email the inquiry to the newsroom through Resend. Returns whether it was accepted for delivery. */
export async function emailInquiry(inquiry: Inquiry, to: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key) return false
  const details = [
    `Kind: ${inquiry.kind}`,
    `Name: ${inquiry.name}`,
    inquiry.company ? `Company: ${inquiry.company}` : null,
    `Email: ${inquiry.email}`,
    inquiry.phone ? `Phone: ${inquiry.phone}` : null,
    inquiry.budget ? `Budget: ${inquiry.budget}` : null,
  ].filter((line): line is string => line !== null)
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.INQUIRY_FROM_EMAIL || 'RBAC News <onboarding@resend.dev>',
      to: [process.env.INQUIRY_TO_EMAIL || to],
      reply_to: inquiry.email,
      subject: `${inquiry.kind === 'advertise' ? 'Advertising inquiry' : 'Message'} from ${inquiry.name}${inquiry.company ? ` (${inquiry.company})` : ''}`,
      text: [...details, '', inquiry.message].join('\n'),
    }),
  })
  return response.ok
}
