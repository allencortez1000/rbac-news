// Checks the inline script that puts the theme on <html> before a page shows (the head's review,
// R14): the theme chosen with the header's lightbulb, or else the system's; the system's also when
// the browser refuses localStorage; and nothing at all on the admin, which keeps the light theme.
//
// Usage: node tests/theme.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import vm from 'node:vm'

const { THEME_KEY, THEME_SCRIPT } = await import('../src/components/site/theme-script.ts')

let passed = 0
const check = (name, run) => {
  run()
  passed++
  console.log(`ok   ${name}`)
}

/** Runs the script on a made-up page; returns the data-theme it put on <html>, or null for none. */
function themeFor({ path = '/', stored = null, systemDark = false, storageRefused = false } = {}) {
  const attributes = {}
  const page = {
    location: { pathname: path },
    matchMedia: (query) => ({ matches: query === '(prefers-color-scheme: dark)' && systemDark }),
    document: { documentElement: { setAttribute: (name, value) => (attributes[name] = value) } },
  }
  // A browser that blocks site data throws as soon as localStorage is touched.
  Object.defineProperty(page, 'localStorage', {
    get() {
      if (storageRefused) throw new Error('SecurityError: access is denied')
      return { getItem: (key) => (key === THEME_KEY ? stored : null) }
    },
  })
  vm.runInNewContext(THEME_SCRIPT, page)
  return attributes['data-theme'] ?? null
}

check('nothing chosen: the system theme, light or dark', () => {
  assert.equal(themeFor({ systemDark: false }), 'light')
  assert.equal(themeFor({ systemDark: true }), 'dark')
})

check('a theme chosen with the lightbulb wins over the system theme', () => {
  assert.equal(themeFor({ stored: 'dark', systemDark: false }), 'dark')
  assert.equal(themeFor({ stored: 'light', systemDark: true }), 'light')
})

check('anything else that is stored is ignored: the system theme', () => {
  assert.equal(themeFor({ stored: 'blue', systemDark: true }), 'dark')
  assert.equal(themeFor({ stored: '', systemDark: false }), 'light')
})

check('a browser that refuses localStorage still gets the system theme', () => {
  assert.equal(themeFor({ storageRefused: true, systemDark: true }), 'dark')
  assert.equal(themeFor({ storageRefused: true, systemDark: false }), 'light')
})

check('the admin (and the old studio) keep the light theme: nothing is put on <html>', () => {
  for (const path of ['/admin', '/admin/', '/admin/stories/new', '/admin/login', '/studio', '/studio/desk']) {
    assert.equal(themeFor({ path, stored: 'dark', systemDark: true }), null, path)
  }
})

check('only the admin itself: /admin-news or /administrators would be site pages', () => {
  assert.equal(themeFor({ path: '/admin-news', systemDark: true }), 'dark')
  assert.equal(themeFor({ path: '/administrators', stored: 'dark' }), 'dark')
  assert.equal(themeFor({ path: '/news/admin', stored: 'dark' }), 'dark')
})

console.log(`\n${passed} theme checks passed`)
