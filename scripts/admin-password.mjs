// Prints the hash of a password for the admin's account list (src/lib/admin/users.ts), so the
// password itself is never written into the code.
//
// Usage: npm run admin:password -- "the new password"   (Node 23.6 or later: it loads the TypeScript source)
const { hashPassword } = await import('../src/lib/admin/auth.ts')

const password = process.argv[2]
if (!password) {
  console.error('Usage: npm run admin:password -- "the new password"')
  process.exit(1)
}
console.log(hashPassword(password))
