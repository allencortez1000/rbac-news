// Checks the Studio's schema with Sanity's own schema checker, the one the Studio runs when it
// opens: a schema with an error (a reserved field name, a missing type) leaves the Studio blank.
// No Sanity project is needed.
//
// Usage: node tests/sanity-schema.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import { schemaTypes } from './helpers/sanity-schema.mjs'

const { groupProblems, validateSchema } = await import('@sanity/schema/_internal')

const groups = groupProblems(validateSchema(schemaTypes).getTypes())
const describe = (severity) =>
  groups.flatMap((group) =>
    group.problems
      .filter((problem) => problem.severity === severity)
      .map((problem) => `${group.path.map((step) => step.name ?? step.kind).join(' > ')}: ${problem.message}`),
  )

const warnings = describe('warning')
for (const warning of warnings) console.log(`warn ${warning}`)
assert.deepEqual(describe('error'), [], 'the Studio schema has errors')
console.log(`ok   the Studio schema has no errors (${schemaTypes.length} types, ${warnings.length} warnings)`)

// The fields the site reads must exist, so an editor can fill them.
const byName = new Map(schemaTypes.map((type) => [type.name, type]))
const fieldNames = (typeName) => (byName.get(typeName)?.fields ?? []).map((field) => field.name)
assert.ok(fieldNames('liveStatus').includes('facebookUrl'), 'Live status has the Facebook live address')
assert.ok(['dateOnly', 'sourceUrl', 'videoSeconds'].every((name) => fieldNames('article').includes(name)), 'articles have every field of the built-in posts')
assert.ok(fieldNames('program').includes('hostName'), 'programs take a host by name')
const episode = byName.get('program').fields.find((field) => field.name === 'episodes').of[0]
assert.ok(episode.fields.some((field) => field.name === 'videoId'), 'episodes take a YouTube video')
assert.ok(fieldNames('siteSettings').includes('ticker'), 'site settings have the ticker')
console.log('ok   the fields the site reads are in the Studio')
