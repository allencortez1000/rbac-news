/**
 * The admin's accounts when the site has no Supabase project set up. With Supabase, the accounts
 * are in its table admin_users instead (scripts/supabase-import.mjs copied these there; `npm run
 * admin:user` adds or changes one), and this list is not used.
 *
 * A password is kept as a hash, never as text: `npm run admin:password -- "new password"` prints
 * the hash to put here.
 */
export interface AdminUser {
  /** What the person types to sign in (letters are matched whatever their case). */
  username: string
  /** The name shown in the admin and saved with what the person changes. */
  name: string
  passwordHash: string
}

export const ADMIN_USERS: AdminUser[] = [
  {
    username: 'rbacadmin',
    name: 'RBAC Admin',
    passwordHash:
      'scrypt:j5D-M7PPKLdcBDnisdjipQ:pUNZCP6lopkPXuLteK5yaqsDQWdDrOWVAXybnItV6xpsvjsmrnxJYQ2kbfuCn20NGesqBmfbxM4CsBEAtFeXdg',
  },
]

export function findAdminUser(username: string): AdminUser | undefined {
  const wanted = username.trim().toLowerCase()
  return ADMIN_USERS.find((user) => user.username.toLowerCase() === wanted)
}
