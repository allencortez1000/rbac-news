// Checks which stories the home page's strip ("5 things today") and banner ticker show, on made-up
// stories: only today's (Manila time), the picked ones first, a fallback called "Top stories" when
// today has fewer than five, the Big Story left to lead its own section; and a ticker of real
// stories, those marked Breaking or else the newest under LATEST. From the head's review (R5, R8).
//
// Usage: node tests/home.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'

const { inPickOrder, selectToday, selectTicker } = await import('../src/components/home/todayPicks.ts')

let passed = 0
const check = async (name, run) => {
  await run()
  passed++
  console.log(`ok   ${name}`)
}

// 2:00 PM on Saturday 12 December 2026, Manila.
const now = new Date('2026-12-12T06:00:00Z')
const story = (id, publishedAt, over = {}) => ({ _id: id, title: id, slug: id, section: 'news', publishedAt, top5: false, featured: false, breaking: false, documentary: false, ...over })
const today = (hour) => `2026-12-12T${String(hour).padStart(2, '0')}:00:00+08:00`
const earlier = (day) => `2026-12-${String(day).padStart(2, '0')}T09:00:00+08:00`
const ids = (strip) => strip.items.map((a) => a._id)

await check('with no story of today the strip is the 5 newest, called "Top stories"', () => {
  const all = [11, 10, 9, 8, 7, 6].map((day) => story(`e${day}`, earlier(day)))
  const strip = selectToday(all, now)
  assert.deepEqual(ids(strip), ['e11', 'e10', 'e9', 'e8', 'e7'])
  assert.equal(strip.allToday, false)
})

await check('today is the Manila date: 12:30 AM Manila (4:30 PM UTC the day before) is today, 11:59 PM the day before is not', () => {
  const justAfterMidnight = ['a', 'b', 'c', 'd', 'e'].map((id, i) => story(id, `2026-12-11T16:${30 + i}:00Z`))
  assert.equal(selectToday(justAfterMidnight, now).allToday, true)
  const all = [story('late', '2026-12-11T15:59:00Z', { top5: true }), ...['a', 'b', 'c', 'd'].map((id, i) => story(id, today(8 + i)))]
  const strip = selectToday(all, now)
  assert.equal(strip.allToday, false)
  assert.deepEqual(ids(strip), ['a', 'b', 'c', 'd', 'late'])
})

await check('her picks come first, then today’s newest, five in all', () => {
  const all = [
    story('t7', today(13)),
    story('t6', today(12)),
    story('p5', today(11), { top5: true }),
    story('t4', today(10)),
    story('p3', today(9), { top5: true }),
    story('t2', today(8)),
  ]
  const strip = selectToday(all, now)
  assert.deepEqual(ids(strip), ['p5', 'p3', 't7', 't6', 't4'])
  assert.equal(strip.allToday, true)
})

await check('her picks go in the order she set, those without a place after them, newest first', () => {
  const all = [
    story('n1', today(13), { top5: true }),
    story('r2', today(12), { top5: true, top5Rank: 2 }),
    story('t', today(11)),
    story('n2', today(10), { top5: true }),
    story('r1', today(9), { top5: true, top5Rank: 1 }),
  ]
  assert.deepEqual(ids(selectToday(all, now)), ['r1', 'r2', 'n1', 'n2', 't'])
  assert.deepEqual(inPickOrder(all.filter((a) => a.top5)).map((a) => a._id), ['r1', 'r2', 'n1', 'n2'])
})

await check('a pick of yesterday is not a pick today: it only fills in as an earlier story', () => {
  const all = [story('t3', today(9)), story('old-pick', earlier(11), { top5: true }), story('t2', today(8)), story('t1', today(7))]
  const strip = selectToday(all, now)
  assert.deepEqual(ids(strip), ['t3', 't2', 't1', 'old-pick'])
  assert.equal(strip.allToday, false)
})

await check('the Big Story stays out of the strip, unless she picked it or today has no fifth story without it', () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((id, i) => story(id, today(12 - i)))
  assert.deepEqual(ids(selectToday([story('big', today(13), { featured: true }), ...five], now, 'big')), ['a', 'b', 'c', 'd', 'e'])
  assert.deepEqual(ids(selectToday([story('big', today(13), { featured: true, top5: true }), ...five], now, 'big')), ['big', 'a', 'b', 'c', 'd'])
  const four = five.slice(0, 4)
  const strip = selectToday([story('big', today(13), { featured: true }), ...four, story('old', earlier(1))], now, 'big')
  assert.deepEqual(ids(strip), ['big', 'a', 'b', 'c', 'd'])
  assert.equal(strip.allToday, true)
  const fallback = [story('e11', earlier(11)), story('big', earlier(10), { featured: true }), ...[9, 8, 7, 6].map((day) => story(`e${day}`, earlier(day)))]
  assert.deepEqual(ids(selectToday(fallback, now, 'big')), ['e11', 'e9', 'e8', 'e7', 'e6'])
})

await check('the ticker lists the stories marked Breaking as links, or else the 5 newest under LATEST', () => {
  const all = [story('a', today(9)), story('b', today(8), { breaking: true, section: 'sports' }), story('c', today(7))]
  const breaking = selectTicker(all, ['BREAKING', 'ALERT'])
  assert.equal(breaking.kind, 'breaking')
  assert.deepEqual(breaking.labels, ['BREAKING', 'ALERT'])
  assert.deepEqual(breaking.items, [{ title: 'b', href: '/sports/b' }])
  assert.deepEqual(selectTicker(all, []).labels, ['BREAKING'])
  const latest = selectTicker([...all, ...[6, 5, 4].map((day) => story(`e${day}`, earlier(day)))].map((a) => ({ ...a, breaking: false })), ['BREAKING'])
  assert.equal(latest.kind, 'latest')
  assert.deepEqual(latest.labels, ['LATEST'])
  assert.deepEqual(latest.items.map((i) => i.title), ['a', 'b', 'c', 'e6', 'e5'])
  assert.equal(selectTicker([], ['BREAKING']), null)
})

console.log(`\n${passed} home page checks passed.`)
