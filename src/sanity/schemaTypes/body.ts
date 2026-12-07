import { defineArrayMember, defineField, defineType } from 'sanity'

/** Portable Text for article bodies and live updates. */
export const body = defineType({
  name: 'body',
  title: 'Body',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Paragraph', value: 'normal' },
        { title: 'Heading 2', value: 'h2' },
        { title: 'Heading 3', value: 'h3' },
        { title: 'Quote', value: 'blockquote' },
      ],
      lists: [
        { title: 'Bullets', value: 'bullet' },
        { title: 'Numbered', value: 'number' },
      ],
      marks: {
        decorators: [
          { title: 'Bold', value: 'strong' },
          { title: 'Italic', value: 'em' },
        ],
        annotations: [
          {
            name: 'link',
            type: 'object',
            title: 'Link',
            fields: [
              defineField({
                name: 'href',
                type: 'url',
                title: 'URL',
                validation: (rule) => rule.uri({ scheme: ['http', 'https', 'mailto', 'tel'] }),
              }),
            ],
          },
        ],
      },
    }),
    defineArrayMember({ type: 'imageBlock' }),
    defineArrayMember({ type: 'videoBlock' }),
    defineArrayMember({ type: 'audioBlock' }),
    defineArrayMember({ type: 'embedBlock' }),
    defineArrayMember({ type: 'pullquote' }),
    defineArrayMember({ type: 'gallery' }),
  ],
})

export const imageBlock = defineType({
  name: 'imageBlock',
  title: 'Image',
  type: 'object',
  fields: [
    defineField({ name: 'image', type: 'image', options: { hotspot: true }, validation: (rule) => rule.required() }),
    defineField({
      name: 'alt',
      type: 'string',
      title: 'Alt text',
      validation: (rule) => rule.required().error('Alt text is required for accessibility.'),
    }),
    defineField({ name: 'caption', type: 'string' }),
    defineField({ name: 'credit', type: 'string' }),
    defineField({ name: 'crop', type: 'string', options: { list: ['3:2', '16:9', '4:5', '1:1'] }, initialValue: '3:2' }),
  ],
  preview: {
    select: { title: 'caption', media: 'image' },
    prepare: ({ title, media }) => ({ title: title || 'Image', media }),
  },
})

export const videoBlock = defineType({
  name: 'videoBlock',
  title: 'Video',
  type: 'object',
  fields: [
    defineField({ name: 'url', type: 'url', title: 'YouTube URL or MP4 URL', validation: (rule) => rule.required() }),
    defineField({ name: 'caption', type: 'string' }),
    defineField({
      name: 'captionsUrl',
      type: 'url',
      title: 'Captions (VTT) URL',
      description: 'Required for self-hosted MP4 to meet accessibility.',
    }),
  ],
  preview: {
    select: { title: 'caption', subtitle: 'url' },
    prepare: ({ title, subtitle }) => ({ title: title || 'Video', subtitle }),
  },
})

export const audioBlock = defineType({
  name: 'audioBlock',
  title: 'Audio',
  type: 'object',
  fields: [
    defineField({ name: 'title', type: 'string', validation: (rule) => rule.required() }),
    defineField({ name: 'file', type: 'file', options: { accept: 'audio/*' } }),
    defineField({ name: 'url', type: 'url', title: 'External audio URL' }),
    defineField({ name: 'duration', type: 'number', description: 'Seconds' }),
  ],
  preview: {
    select: { title: 'title' },
    prepare: ({ title }) => ({ title: title || 'Audio' }),
  },
})

export const embedBlock = defineType({
  name: 'embedBlock',
  title: 'Embed',
  type: 'object',
  fields: [
    defineField({ name: 'url', type: 'url', title: 'YouTube or X post URL', validation: (rule) => rule.required() }),
    defineField({ name: 'caption', type: 'string' }),
  ],
  preview: {
    select: { subtitle: 'url' },
    prepare: ({ subtitle }) => ({ title: 'Embed', subtitle }),
  },
})

export const pullquote = defineType({
  name: 'pullquote',
  title: 'Pull quote',
  type: 'object',
  fields: [
    defineField({ name: 'text', type: 'text', rows: 3, validation: (rule) => rule.required() }),
    defineField({ name: 'attribution', type: 'string' }),
  ],
  preview: { select: { title: 'text' } },
})

export const gallery = defineType({
  name: 'gallery',
  title: 'Gallery',
  type: 'object',
  fields: [
    defineField({ name: 'images', type: 'array', of: [defineArrayMember({ type: 'imageBlock' })], validation: (rule) => rule.min(2) }),
    defineField({ name: 'caption', type: 'string' }),
  ],
  preview: {
    select: { title: 'caption' },
    prepare: ({ title }) => ({ title: title || 'Gallery' }),
  },
})
