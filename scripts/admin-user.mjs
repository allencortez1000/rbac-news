#!/usr/bin/env node
/**
 * The admin's accounts in the Supabase project (the table admin_users): adds one, changes the name
 * or password of one, removes one, or lists them. Without Supabase the accounts are in
 * src/lib/admin/users.ts instead (npm run admin:password).
 *
 * Usage, from the project folder (Node 23.6 or later: it loads the TypeScript source):
 *   npm run admin:user -- <username> "<name shown in the admin>" "<password>"   adds or changes an account
 *   npm run admin:user -- --remove <username>                                  removes an account
 *   npm run admin:user -- --list                                               lists the accounts
 *
 * SUPABASE_URL and SUPABASE_SECRET_KEY are read from .env.local when they are not set. The password
 * is kept as a hash (src/lib/admin/auth.ts), never as text. Removing an account signs its person
 * out at their next page; after a new password, someone already signed in stays signed in until
 * their session ends (twelve hours at most): change ADMIN_SESSION_SECRET to sign everyone out.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const USAGE = `Usage:
  npm run admin:user -- <username> "<name shown in the admin>" "<password>"
  npm run admin:user -- --remove <username>
  npm run admin:user -- --list`

function fail(message) {
  console.error(message)
  process.exit(1)
}

for (const name of ['.env.local', '.env']) {
  const file = path.join(ROOT, name)
  if (fs.existsSync(file)) process.loadEnvFile(file)
}
const url = process.env.SUPABASE_URL?.trim()
const key = process.env.SUPABASE_SECRET_KEY?.trim()
if (!url || !key) fail('Set SUPABASE_URL and SUPABASE_SECRET_KEY (in .env.local) first: see README.md, "Database: Supabase".')

const { createClient } = await import('@supabase/supabase-js')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const args = process.argv.slice(2)

if (args[0] === '--list') {
  const { data, error } = await db.from('admin_users').select('username,name,created_at').order('username')
  if (error) fail(`Supabase: ${error.message}`)
  if (!data.length) console.log('No accounts yet.')
  for (const user of data) console.log(`${user.username.padEnd(20)} ${user.name}   (since ${user.created_at.slice(0, 10)})`)
} else if (args[0] === '--remove') {
  const username = args[1]?.trim().toLowerCase()
  if (!username) fail(USAGE)
  const { data, error } = await db.from('admin_users').delete().eq('username', username).select('username')
  if (error) fail(`Supabase: ${error.message}`)
  console.log(data.length ? `Removed ${username}.` : `There is no account ${username}.`)
} else {
  const [given, name, password] = args
  const username = given?.trim().toLowerCase()
  if (!username || !name?.trim() || !password || username.startsWith('-')) fail(USAGE)
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) fail('A username is 3 to 40 letters, digits, dots, dashes or underscores.')
  if (password.length < 10) fail('Choose a password of at least 10 characters.')
  const { hashPassword } = await import('../src/lib/admin/auth.ts')
  const { data: before, error: readError } = await db.from('admin_users').select('username').eq('username', username).maybeSingle()
  if (readError) fail(`Supabase: ${readError.message}`)
  const { error } = await db.from('admin_users').upsert({ username, name: name.trim(), password_hash: hashPassword(password) }, { onConflict: 'username' })
  if (error) fail(`Supabase: ${error.message}`)
  console.log(`${before ? 'Changed' : 'Added'} ${username} (${name.trim()}): they sign in at /admin/login.`)
}
