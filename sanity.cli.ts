/**
 * Lets `npx sanity <command>` (dataset import and export, CORS origins, schema deploy, typegen)
 * run from this folder. It reads the same variables as the site.
 */
import { defineCliConfig } from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
    dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',
  },
})
