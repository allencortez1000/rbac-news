import { defineArrayMember, defineField, defineType } from 'sanity'

export const author = defineType({
  name: 'author',
  title: 'Author',
  type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: (rule) => rule.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'name' }, validation: (rule) => rule.required() }),
    defineField({ name: 'role', type: 'string' }),
    defineField({ name: 'bio', type: 'text', rows: 3 }),
    defineField({ name: 'avatar', type: 'image', options: { hotspot: true }, fields: [defineField({ name: 'alt', type: 'string' })] }),
    defineField({ name: 'socials', type: 'array', of: [defineArrayMember({ type: 'social' })] }),
  ],
  preview: { select: { title: 'name', subtitle: 'role', media: 'avatar' } },
})

export const tag = defineType({
  name: 'tag',
  title: 'Tag',
  type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: (rule) => rule.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'name' }, validation: (rule) => rule.required() }),
  ],
})
