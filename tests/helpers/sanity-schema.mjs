// Loads the Studio's schema types (src/sanity/schemaTypes) in plain Node, for the tests.
import { registerHooks } from 'node:module'

// The schema files import define* helpers from "sanity", which only return what they are given;
// the whole Studio package is not needed to read them. Their own imports leave out ".ts".
const helpers = 'export const defineType = (x) => x; export const defineField = (x) => x; export const defineArrayMember = (x) => x;'
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'sanity') return { url: 'data:text/javascript,' + encodeURIComponent(helpers), shortCircuit: true }
    if (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') && !/\.[cm]?[jt]s$/.test(specifier)) return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})

export const { schemaTypes } = await import('../../src/sanity/schemaTypes/index.ts')
