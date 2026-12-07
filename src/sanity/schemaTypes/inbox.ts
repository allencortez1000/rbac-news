import { defineField, defineType } from 'sanity'

/** Written by /api/inquiry (contact and advertise forms). */
export const inquiry = defineType({
  name: 'inquiry',
  title: 'Inquiry',
  type: 'document',
  readOnly: false,
  fields: [
    defineField({ name: 'kind', type: 'string', options: { list: ['advertise', 'contact'] } }),
    defineField({ name: 'name', type: 'string' }),
    defineField({ name: 'company', type: 'string' }),
    defineField({ name: 'email', type: 'string' }),
    defineField({ name: 'phone', type: 'string' }),
    defineField({ name: 'budget', type: 'string' }),
    defineField({ name: 'message', type: 'text' }),
    defineField({ name: 'createdAt', type: 'datetime' }),
    defineField({ name: 'status', type: 'string', options: { list: ['new', 'in-progress', 'closed'] }, initialValue: 'new' }),
  ],
  orderings: [{ title: 'Newest', name: 'createdDesc', by: [{ field: 'createdAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'name', subtitle: 'kind', status: 'status' },
    prepare: ({ title, subtitle, status }) => ({ title, subtitle: `${subtitle} · ${status}` }),
  },
})

/** Written by /api/subscribe (newsletter sign-ups). */
export const subscriber = defineType({
  name: 'subscriber',
  title: 'Subscriber',
  type: 'document',
  fields: [
    defineField({ name: 'email', type: 'string', validation: (rule) => rule.required().email() }),
    defineField({ name: 'createdAt', type: 'datetime' }),
    defineField({ name: 'source', type: 'string' }),
  ],
  preview: { select: { title: 'email', subtitle: 'source' } },
})
