'use client'

/**
 * Sanity Studio, mounted at /studio by src/app/studio/[[...tool]]/page.tsx.
 * Relative imports: the Sanity CLI also loads this file and does not know the "@/" alias.
 */
import { visionTool } from '@sanity/vision'
import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { SITE_URL } from './src/lib/site'
import { apiVersion, dataset, projectId, studioBasePath } from './src/sanity/env'
import { schemaTypes } from './src/sanity/schemaTypes'
import { SINGLETONS, structure } from './src/sanity/structure'

export default defineConfig({
  name: 'rbac-news',
  title: 'RBAC News',
  basePath: studioBasePath,
  // The studio page shows a setup note instead of the Studio while the project ID is empty.
  projectId: projectId || 'placeholder',
  dataset,
  schema: {
    types: schemaTypes,
    templates: (templates) => templates.filter(({ schemaType }) => !SINGLETONS.has(schemaType)),
  },
  document: {
    actions: (actions, { schemaType }) =>
      SINGLETONS.has(schemaType) ? actions.filter(({ action }) => !['unpublish', 'delete', 'duplicate'].includes(action ?? '')) : actions,
    productionUrl: async (previous, { document }) => {
      const slug = (document.slug as { current?: string } | undefined)?.current
      const section = document.section as string | undefined
      return document._type === 'article' && slug && section ? `${SITE_URL}/${section}/${slug}` : previous
    },
  },
  plugins: [structureTool({ structure }), visionTool({ defaultApiVersion: apiVersion })],
})
