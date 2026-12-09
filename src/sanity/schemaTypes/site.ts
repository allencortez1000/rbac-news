import { defineArrayMember, defineField, defineType } from 'sanity'
import { isFacebookShareLink, isFacebookVideoUrl } from '../../lib/facebook-live'

/** Singleton, document ID "liveStatus". */
export const liveStatus = defineType({
  name: 'liveStatus',
  title: 'Live status',
  type: 'document',
  description: 'One document: what the home banner and the Live page show.',
  fieldsets: [
    { name: 'facebook', title: 'Facebook Live (comes first)', options: { collapsible: false } },
    { name: 'youtube', title: 'YouTube', description: 'The site finds RBAC’s YouTube live by itself. Use these only to show a video by hand.', options: { collapsible: true, collapsed: true } },
  ],
  fields: [
    defineField({
      name: 'facebookUrl',
      type: 'url',
      title: 'Facebook live address',
      description:
        'While RBAC is live on Facebook: open the live video on facebook.com and paste the address from the browser bar (…/videos/…), then Publish. The site shows it within a minute or two, before YouTube. Clear it and Publish when the live ends.',
      fieldset: 'facebook',
      validation: (rule) =>
        rule.custom((value?: string) => {
          if (!value) return true
          if (isFacebookShareLink(value)) return 'This is a Share link, which Facebook’s player cannot show. Open the video and copy the address from the browser bar (…/videos/…).'
          return isFacebookVideoUrl(value) ? true : 'Paste the address of the live video on facebook.com (…/videos/…).'
        }),
    }),
    defineField({ name: 'facebookTitle', type: 'string', title: 'Title shown on the site', description: 'Optional. Default: “RBAC News Live”.', fieldset: 'facebook' }),
    defineField({
      name: 'isLive',
      type: 'boolean',
      title: 'Show a YouTube video as live',
      initialValue: false,
      description: 'Usually not needed. Turn on to show the YouTube address below as live.',
      fieldset: 'youtube',
    }),
    defineField({ name: 'youtubeUrl', type: 'url', title: 'YouTube live URL or video URL', fieldset: 'youtube' }),
    defineField({ name: 'youtubeChannelId', type: 'string', title: 'YouTube channel ID (fallback)', fieldset: 'youtube' }),
    defineField({ name: 'title', type: 'string', title: 'Stream title', fieldset: 'youtube' }),
    defineField({ name: 'nextProgram', type: 'reference', to: [{ type: 'program' }] }),
    defineField({ name: 'nextStart', type: 'datetime', description: 'Optional override; otherwise computed from the program schedule.' }),
    defineField({ name: 'lastStreamUrl', type: 'url', title: 'Last stream replay URL', description: 'Shown on /live when offline.' }),
  ],
  preview: {
    select: { isLive: 'isLive', title: 'title', facebookUrl: 'facebookUrl', facebookTitle: 'facebookTitle' },
    prepare: ({ isLive, title, facebookUrl, facebookTitle }) =>
      facebookUrl
        ? { title: '● LIVE on Facebook', subtitle: facebookTitle || 'RBAC News Live' }
        : { title: isLive ? '● LIVE on YouTube' : 'Not live by hand', subtitle: title },
  },
})

/** Singleton, document ID "siteSettings". */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  groups: [
    { name: 'brand', title: 'Brand & contact', default: true },
    { name: 'ticker', title: 'Home ticker' },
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
      name: 'ticker',
      type: 'object',
      title: 'Breaking-news ticker',
      description: 'The red strip on the home banner. Remove every line to hide it.',
      group: 'ticker',
      fields: [
        defineField({
          name: 'labels',
          type: 'array',
          title: 'Labels',
          description: 'Shown in turn in the red box, e.g. BREAKING, ALERT.',
          of: [defineArrayMember({ type: 'string' })],
        }),
        defineField({ name: 'items', type: 'array', title: 'Lines', description: 'The lines that scroll by.', of: [defineArrayMember({ type: 'string' })] }),
      ],
    }),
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
