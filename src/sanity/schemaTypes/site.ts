import { defineArrayMember, defineField, defineType } from 'sanity'

/** Singleton, document ID "liveStatus". */
export const liveStatus = defineType({
  name: 'liveStatus',
  title: 'Live status',
  type: 'document',
  description: 'One document. Flip “Is live” to switch the whole site to live mode.',
  fields: [
    defineField({
      name: 'isLive',
      type: 'boolean',
      title: 'Is live',
      initialValue: false,
      description: 'Turn on when the YouTube stream starts. The site updates within 10 seconds.',
    }),
    defineField({ name: 'youtubeUrl', type: 'url', title: 'YouTube live URL or video URL' }),
    defineField({ name: 'youtubeChannelId', type: 'string', title: 'YouTube channel ID (fallback)' }),
    defineField({ name: 'title', type: 'string', title: 'Stream title' }),
    defineField({ name: 'nextProgram', type: 'reference', to: [{ type: 'program' }] }),
    defineField({ name: 'nextStart', type: 'datetime', description: 'Optional override; otherwise computed from the program schedule.' }),
    defineField({ name: 'lastStreamUrl', type: 'url', title: 'Last stream replay URL', description: 'Shown on /live when offline.' }),
  ],
  preview: {
    select: { isLive: 'isLive', title: 'title' },
    prepare: ({ isLive, title }) => ({ title: isLive ? '● LIVE' : 'Offline', subtitle: title }),
  },
})

/** Singleton, document ID "siteSettings". */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  groups: [
    { name: 'brand', title: 'Brand & contact', default: true },
    { name: 'advertise', title: 'Advertise' },
    { name: 'ads', title: 'House ads' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({ name: 'siteName', type: 'string', initialValue: 'RBAC News', group: 'brand' }),
    defineField({ name: 'tagline', type: 'string', group: 'brand' }),
    defineField({ name: 'description', type: 'text', rows: 2, group: 'seo', title: 'Default meta description' }),
    defineField({ name: 'email', type: 'string', group: 'brand' }),
    defineField({ name: 'phone', type: 'string', group: 'brand' }),
    defineField({ name: 'address', type: 'string', group: 'brand' }),
    defineField({ name: 'socials', type: 'array', of: [defineArrayMember({ type: 'social' })], group: 'brand' }),
    defineField({
      name: 'packages',
      type: 'array',
      group: 'advertise',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'package',
          fields: [
            defineField({ name: 'name', type: 'string', validation: (rule) => rule.required() }),
            defineField({ name: 'price', type: 'string', initialValue: 'On request' }),
            defineField({ name: 'audience', type: 'string' }),
            defineField({ name: 'includes', type: 'array', of: [defineArrayMember({ type: 'string' })] }),
            defineField({ name: 'highlight', type: 'boolean', initialValue: false }),
          ],
          preview: { select: { title: 'name', subtitle: 'price' } },
        }),
      ],
    }),
    defineField({
      name: 'audienceStats',
      type: 'array',
      group: 'advertise',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'stat',
          fields: [
            defineField({ name: 'label', type: 'string' }),
            defineField({ name: 'value', type: 'string' }),
            defineField({ name: 'note', type: 'string' }),
          ],
        }),
      ],
    }),
    defineField({ name: 'mediaKit', type: 'file', title: 'Media kit (PDF)', group: 'advertise' }),
    defineField({ name: 'houseAdLeaderboard', type: 'houseAd', title: 'Leaderboard (section pages)', group: 'ads' }),
    defineField({ name: 'houseAdMpu', type: 'houseAd', title: 'MPU (article sidebar)', group: 'ads' }),
    defineField({ name: 'ogImage', type: 'image', title: 'Default share image', group: 'seo' }),
  ],
  preview: { prepare: () => ({ title: 'Site settings' }) },
})
