import { defineField, defineType } from 'sanity'

export const heroImage = defineType({
  name: 'heroImage',
  title: 'Hero image',
  type: 'image',
  options: { hotspot: true },
  fields: [
    defineField({ name: 'alt', type: 'string', title: 'Alt text', validation: (rule) => rule.required().error('Alt text is required.') }),
    defineField({ name: 'caption', type: 'string' }),
    defineField({ name: 'credit', type: 'string' }),
    // Not "crop": Sanity keeps that name for the image's own crop, and refuses the field.
    defineField({
      name: 'aspect',
      type: 'string',
      title: 'Crop',
      options: { list: ['3:2', '16:9', '4:5'] },
      initialValue: '16:9',
      validation: (rule) => rule.required(),
    }),
  ],
})

export const social = defineType({
  name: 'social',
  title: 'Social link',
  type: 'object',
  fields: [
    defineField({
      name: 'platform',
      type: 'string',
      options: { list: ['facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube', 'website'] },
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'url', type: 'url', validation: (rule) => rule.required() }),
  ],
  preview: { select: { title: 'platform', subtitle: 'url' } },
})

export const houseAd = defineType({
  name: 'houseAd',
  title: 'House ad',
  type: 'object',
  description: "Leave the image empty to show RBAC's own “Advertise with us” creative.",
  fields: [
    defineField({ name: 'image', type: 'image', options: { hotspot: true } }),
    defineField({ name: 'alt', type: 'string' }),
    defineField({ name: 'url', type: 'url', validation: (rule) => rule.uri({ allowRelative: true }) }),
  ],
})
