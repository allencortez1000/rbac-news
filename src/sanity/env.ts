// Relative imports only under src/sanity: the Sanity CLI loads these files without the
// tsconfig "@/" alias.

/** Empty when the site runs on the built-in sample content. */
export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || ''

export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'

export const apiVersion = '2025-10-01'

export const studioBasePath = '/studio'
