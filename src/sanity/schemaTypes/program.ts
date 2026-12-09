import { defineArrayMember, defineField, defineType } from 'sanity'
import { youtubeId } from '../../components/article/youtube'
import { DAY_KEYS, DAY_LABELS } from '../../lib/sections'

const HH_MM = /^\d{2}:\d{2}$/

export const program = defineType({
  name: 'program',
  title: 'Radio program',
  type: 'document',
  fields: [
    defineField({ name: 'title', type: 'string', validation: (rule) => rule.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'title' }, validation: (rule) => rule.required() }),
    defineField({ name: 'host', type: 'reference', to: [{ type: 'author' }], description: 'The host’s author profile, if they have one.' }),
    defineField({ name: 'hostName', type: 'string', title: 'Host name', description: 'The host’s name, when they have no author profile.' }),
    defineField({
      name: 'coverArt',
      type: 'image',
      options: { hotspot: true },
      fields: [defineField({ name: 'alt', type: 'string', validation: (rule) => rule.required() })],
    }),
    defineField({ name: 'description', type: 'text', rows: 4 }),
    defineField({
      name: 'schedule',
      type: 'array',
      description: 'Times are Asia/Manila (24-hour, HH:MM).',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'slot',
          fields: [
            defineField({
              name: 'day',
              type: 'string',
              options: { list: DAY_KEYS.map((value) => ({ title: DAY_LABELS[value], value })) },
              validation: (rule) => rule.required(),
            }),
            defineField({ name: 'start', type: 'string', validation: (rule) => rule.required().regex(HH_MM, { name: 'HH:MM' }) }),
            defineField({ name: 'end', type: 'string', validation: (rule) => rule.required().regex(HH_MM, { name: 'HH:MM' }) }),
          ],
          preview: {
            select: { day: 'day', start: 'start', end: 'end' },
            prepare: ({ day, start, end }) => ({ title: `${day} ${start}–${end}` }),
          },
        }),
      ],
    }),
    defineField({
      name: 'streamUrl',
      type: 'url',
      title: 'Live stream URL (audio)',
      validation: (rule) => rule.uri({ allowRelative: true }),
    }),
    defineField({
      name: 'episodes',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'episode',
          fields: [
            defineField({ name: 'title', type: 'string', validation: (rule) => rule.required() }),
            defineField({ name: 'date', type: 'date', validation: (rule) => rule.required() }),
            defineField({
              name: 'videoId',
              type: 'string',
              title: 'YouTube video',
              description: 'The episode on YouTube: its address (youtube.com/watch?v=…) or its id.',
              validation: (rule) =>
                rule.custom((value?: string) =>
                  !value?.trim() || /^[A-Za-z0-9_-]{11}$/.test(value.trim()) || youtubeId(value.trim()) ? true : 'Paste the video’s YouTube address or its 11-character id.',
                ),
            }),
            defineField({ name: 'audioFile', type: 'file', options: { accept: 'audio/*' } }),
            defineField({ name: 'audioUrl', type: 'url', title: 'or audio URL', validation: (rule) => rule.uri({ allowRelative: true }) }),
            defineField({ name: 'duration', type: 'number', description: 'Seconds' }),
            defineField({ name: 'description', type: 'text', rows: 2 }),
          ],
          preview: { select: { title: 'title', subtitle: 'date' } },
        }),
      ],
    }),
  ],
  preview: {
    select: { title: 'title', host: 'host.name', hostName: 'hostName', media: 'coverArt' },
    prepare: ({ title, host, hostName, media }) => ({ title, subtitle: host || hostName, media }),
  },
})
