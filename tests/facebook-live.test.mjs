// Checks how the site finds out that RBAC News is live on Facebook, against a stand-in for
// Facebook's Graph API on this computer: a live broadcast is found and given an embeddable
// address, other broadcasts are ignored, a field the API does not know is dropped and asked
// again, a bad token and an unreachable Facebook are reported without the token, the hand-set
// address wins, then the address an editor set in the Studio, and one answer is reused for 30
// seconds.
// No Facebook account is needed.
//
// Usage: node tests/facebook-live.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import http from 'node:http'

const { askFacebookPage, getFacebookLive } = await import('../src/lib/facebook-live.ts')

let reply = () => ({ data: [] })
const asked = []
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  asked.push({ path: url.pathname, fields: url.searchParams.get('fields'), token: url.searchParams.get('access_token') })
  const { status = 200, body } = reply(url)
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const graph = `http://127.0.0.1:${server.address().port}/v27.0`
let passed = 0
const check = async (name, run) => {
  asked.length = 0
  await run()
  passed++
  console.log(`ok   ${name}`)
}

await check('a live broadcast is found, with an absolute address and its title', async () => {
  reply = () => ({
    body: {
      data: [
        { id: '9', status: 'VOD', title: 'Yesterday', permalink_url: '/rbacnews/videos/111/' },
        { id: '10', status: 'LIVE', title: '  RBAC News Live: Balita  ', permalink_url: '/rbacnews/videos/222/' },
      ],
    },
  })
  const live = await askFacebookPage('page-token', 'me', graph)
  assert.deepEqual(live, { href: 'https://www.facebook.com/rbacnews/videos/222/', title: 'RBAC News Live: Balita' })
  assert.equal(asked[0].path, '/v27.0/me/live_videos')
  assert.equal(asked[0].token, 'page-token')
})

await check('nothing live: ended, scheduled and saved broadcasts are not live', async () => {
  reply = () => ({ body: { data: [{ id: '1', status: 'LIVE_STOPPED' }, { id: '2', status: 'SCHEDULED_LIVE' }, { id: '3', status: 'VOD' }] } })
  assert.equal(await askFacebookPage('t', 'me', graph), null)
  reply = () => ({ body: { data: [] } })
  assert.equal(await askFacebookPage('t', 'me', graph), null)
})

await check('a field the API does not know is dropped, and the address is made from the video id', async () => {
  reply = (url) =>
    url.searchParams.get('fields').includes('permalink_url')
      ? { status: 400, body: { error: { code: 100, type: 'OAuthException', message: '(#100) Tried accessing nonexisting field (permalink_url)' } } }
      : { body: { data: [{ id: '10', status: 'LIVE', title: 'Live', video: { id: '333' } }] } }
  const live = await askFacebookPage('t', '123456', graph)
  assert.deepEqual(live, { href: 'https://www.facebook.com/watch/?v=333', title: 'Live' })
  assert.equal(asked.length, 2)
  assert.equal(asked[1].path, '/v27.0/123456/live_videos')
})

await check('a refused or expired token is reported as "token", without the token itself', async () => {
  reply = () => ({ status: 400, body: { error: { code: 190, type: 'OAuthException', message: 'Error validating access token: secret-token' } } })
  await assert.rejects(askFacebookPage('secret-token', 'me', graph), (error) => error.message === 'token')
  reply = () => ({ status: 403, body: { error: { code: 200, message: 'Requires pages_read_engagement permission' } } })
  await assert.rejects(askFacebookPage('secret-token', 'me', graph), (error) => error.message === 'token')
})

await check('Facebook out of reach is reported as "unreachable"', async () => {
  await assert.rejects(askFacebookPage('t', 'me', 'http://127.0.0.1:9/v27.0'), (error) => error.message === 'unreachable')
})

await check('the site: nothing set means nothing live; the hand-set address wins over the token', async () => {
  delete process.env.RBAC_FACEBOOK_LIVE_URL
  delete process.env.RBAC_FACEBOOK_PAGE_TOKEN
  assert.deepEqual(await getFacebookLive(), { live: null, via: 'none' })
  process.env.RBAC_FACEBOOK_PAGE_TOKEN = 'page-token'
  process.env.RBAC_FACEBOOK_GRAPH_URL = graph
  process.env.RBAC_FACEBOOK_LIVE_URL = 'https://www.facebook.com/rbacnews/videos/999/'
  assert.deepEqual(await getFacebookLive(), { live: { href: 'https://www.facebook.com/rbacnews/videos/999/', title: 'RBAC News Live' }, via: 'setting' })
  assert.equal(asked.length, 0)
  // Not a Facebook address: ignored.
  process.env.RBAC_FACEBOOK_LIVE_URL = 'https://example.com/live'
  reply = () => ({ body: { data: [{ id: '10', status: 'LIVE', title: 'Now', permalink_url: '/rbacnews/videos/444/' }] } })
  assert.deepEqual(await getFacebookLive(), { live: { href: 'https://www.facebook.com/rbacnews/videos/444/', title: 'Now' }, via: 'page' })
})

await check('a Facebook share link set by hand is not shown: its player refuses it, and the site says why', async () => {
  const token = process.env.RBAC_FACEBOOK_PAGE_TOKEN
  delete process.env.RBAC_FACEBOOK_PAGE_TOKEN
  for (const link of ['https://www.facebook.com/share/v/1A5dUULtAp/', 'https://fb.watch/abc123/']) {
    process.env.RBAC_FACEBOOK_LIVE_URL = link
    assert.deepEqual(await getFacebookLive(), { live: null, via: 'setting', problem: 'share-link' })
  }
  process.env.RBAC_FACEBOOK_LIVE_URL = 'https://www.facebook.com/61576672141564/videos/1967586711283464/'
  assert.equal((await getFacebookLive()).live?.href, 'https://www.facebook.com/61576672141564/videos/1967586711283464/')
  process.env.RBAC_FACEBOOK_LIVE_URL = 'https://example.com/live'
  process.env.RBAC_FACEBOOK_PAGE_TOKEN = token
})

await check('the site: one answer from Facebook is reused, not asked again for every visitor', async () => {
  reply = () => ({ body: { data: [] } })
  const again = await getFacebookLive()
  assert.equal(again.live?.title, 'Now')
  assert.equal(asked.length, 0)
})

await check('the Studio: its address wins over the token, loses to the site setting, and is read at most every 30 seconds', async () => {
  delete process.env.RBAC_FACEBOOK_LIVE_URL
  let reads = 0
  const studio = async () => (reads++, { url: 'https://www.facebook.com/rbacnews/videos/555/', title: 'Studio title' })
  assert.deepEqual(await getFacebookLive(studio), { live: { href: 'https://www.facebook.com/rbacnews/videos/555/', title: 'Studio title' }, via: 'studio' })
  await getFacebookLive(studio)
  assert.equal(reads, 1)
  assert.equal(asked.length, 0)
  process.env.RBAC_FACEBOOK_LIVE_URL = 'https://www.facebook.com/rbacnews/videos/999/'
  assert.equal((await getFacebookLive(studio)).via, 'setting')
  delete process.env.RBAC_FACEBOOK_LIVE_URL
})

await check('the admin’s own file is read every time, so a live saved or ended there shows at once', async () => {
  let saved = { url: 'https://www.facebook.com/rbacnews/videos/777/', title: null }
  const admin = async () => saved
  assert.equal((await getFacebookLive(admin, 0)).live?.href, 'https://www.facebook.com/rbacnews/videos/777/')
  saved = null
  assert.equal((await getFacebookLive(admin, 0)).via, 'page', 'ended: left to the token at once')
  saved = { url: 'https://www.facebook.com/rbacnews/videos/778/', title: 'Again' }
  assert.deepEqual((await getFacebookLive(admin, 0)).live, { href: 'https://www.facebook.com/rbacnews/videos/778/', title: 'Again' })
})

await check('the Studio: an empty address, a share link or a Studio out of reach leave it to the token', async () => {
  const none = async () => null
  assert.equal((await getFacebookLive(none)).via, 'page')
  const share = async () => ({ url: 'https://www.facebook.com/share/v/1A5dUULtAp/', title: null })
  assert.equal((await getFacebookLive(share)).via, 'page')
  const down = async () => {
    throw new Error('fetch failed')
  }
  assert.equal((await getFacebookLive(down)).via, 'page')
  // With no token, the share link is reported, as the site's setting is.
  const token = process.env.RBAC_FACEBOOK_PAGE_TOKEN
  delete process.env.RBAC_FACEBOOK_PAGE_TOKEN
  assert.deepEqual(await getFacebookLive(share), { live: null, via: 'studio', problem: 'share-link' })
  assert.deepEqual(await getFacebookLive(none), { live: null, via: 'none' })
  process.env.RBAC_FACEBOOK_PAGE_TOKEN = token
})

server.close()
console.log(`\n${passed} checks passed`)
