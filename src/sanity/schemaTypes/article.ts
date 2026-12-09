import { defineArrayMember, defineField, defineType } from 'sanity'
import { SECTIONS, SECTION_LABELS } from '../../lib/sections'

export const article = defineType({
  name: 'article',
  title: 'Article',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'meta', title: 'Metadata' },
    { name: 'flags', title: 'Placement' },
    { name: 'live', title: 'Live updates' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      // A long headline is allowed (some of the official site's are), but cards cut it short.
      validation: (rule) => [rule.required(), rule.max(120).warning('Over 120 characters: cards will cut it short.')],
      group: 'content',
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required(),
      group: 'content',
    }),
    defineField({
      name: 'section',
      type: 'string',
      options: { list: SECTIONS.map((value) => ({ title: SECTION_LABELS[value], value })), layout: 'radio' },
      validation: (rule) => rule.required(),
      group: 'content',
    }),
    defineField({
      name: 'kicker',
      type: 'string',
      description: 'Short label above the headline, e.g. “Weather”, “Local government”.',
      validation: (rule) => rule.required().max(40),
      group: 'content',
    }),
    defineField({
      name: 'dek',
      type: 'text',
      rows: 2,
      description: 'One-sentence summary shown under the headline and on cards.',
      validation: (rule) => [rule.required(), rule.max(220).warning('Over 220 characters: cards will cut it short.')],
      group: 'content',
    }),
    defineField({ name: 'heroImage', type: 'heroImage', group: 'content' }),
    defineField({ name: 'body', type: 'body', group: 'content' }),
    defineField({ name: 'author', type: 'reference', to: [{ type: 'author' }], validation: (rule) => rule.required(), group: 'meta' }),
    defineField({ name: 'tags', type: 'array', of: [defineArrayMember({ type: 'reference', to: [{ type: 'tag' }] })], group: 'meta' }),
    defineField({
      name: 'status',
      type: 'string',
      title: 'Workflow status',
      options: {
        list: [
          { title: 'Draft', value: 'draft' },
          { title: 'In review', value: 'review' },
          { title: 'Published', value: 'published' },
        ],
        layout: 'radio',
      },
      // A new story goes on the site when Publish is pressed. Draft or In review keeps a published
      // story off the site (it still shows in preview).
      initialValue: 'published',
      description: 'Published: on the site once you press Publish. Draft or In review: kept off the site, even after Publish.',
      validation: (rule) => rule.required(),
      group: 'meta',
    }),
    defineField({
      name: 'publishedAt',
      type: 'datetime',
      description: 'A time in the future keeps the story off the site until then.',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
      group: 'meta',
    }),
    defineField({ name: 'updatedAt', type: 'datetime', group: 'meta' }),
    defineField({
      name: 'dateOnly',
      type: 'boolean',
      title: 'Date only',
      description: 'Show the date without a time, when the time of the story is not known.',
      initialValue: false,
      group: 'meta',
    }),
    defineField({ name: 'sourceUrl', type: 'url', title: 'Source', description: 'Where the story was taken from, if it gave a link.', group: 'meta' }),
    defineField({ name: 'videoSeconds', type: 'number', title: 'Video length (seconds)', description: 'For a video story.', group: 'meta' }),
    defineField({
      name: 'type',
      type: 'string',
      options: {
        list: [
          { title: 'Standard', value: 'standard' },
          { title: 'Liveblog', value: 'liveblog' },
        ],
        layout: 'radio',
      },
      initialValue: 'standard',
      group: 'live',
    }),
    defineField({
      name: 'liveUpdates',
      type: 'array',
      hidden: ({ parent }) => (parent as { type?: string } | undefined)?.type !== 'liveblog',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'liveUpdate',
          fields: [
            defineField({ name: 'time', type: 'datetime', validation: (rule) => rule.required() }),
            defineField({ name: 'title', type: 'string' }),
            defineField({ name: 'body', type: 'body' }),
            defineField({ name: 'pinned', type: 'boolean', initialValue: false }),
          ],
          preview: { select: { title: 'title', subtitle: 'time' } },
        }),
      ],
      group: 'live',
    }),
    defineField({
      name: 'breaking',
      type: 'boolean',
      initialValue: false,
      description: 'Shows the red breaking strip on every page.',
      group: 'flags',
    }),
    defineField({
      name: 'top5',
      type: 'boolean',
      initialValue: false,
      description: 'Appears in “5 things today” on the home page.',
      group: 'flags',
    }),
    defineField({ name: 'featured', type: 'boolean', initialValue: false, description: 'Eligible for The Big Story.', group: 'flags' }),
    defineField({
      name: 'documentary',
      type: 'boolean',
      initialValue: false,
      description: 'Shows in the Documentaries & features rail.',
      group: 'flags',
    }),
    defineField({ name: 'seoTitle', type: 'string', group: 'seo' }),
    defineField({ name: 'seoDescription', type: 'text', rows: 2, group: 'seo' }),
  ],
  orderings: [{ title: 'Newest', name: 'publishedDesc', by: [{ field: 'publishedAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title', subtitle: 'section', media: 'heroImage', status: 'status' },
    prepare: ({ title, subtitle, media, status }) => ({ title, subtitle: `${subtitle} · ${status}`, media }),
  },
})
