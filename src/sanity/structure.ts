import type { StructureResolver } from 'sanity/structure'

/** One-of-a-kind documents, edited in place under a fixed document ID. */
export const SINGLETONS = new Set(['liveStatus', 'siteSettings'])

export const structure: StructureResolver = (S) =>
  S.list()
    .title('RBAC News')
    .items([
      S.listItem().title('Live status').id('liveStatus').child(S.document().schemaType('liveStatus').documentId('liveStatus')),
      S.listItem().title('Site settings').id('siteSettings').child(S.document().schemaType('siteSettings').documentId('siteSettings')),
      S.divider(),
      S.documentTypeListItem('article').title('Articles'),
      S.documentTypeListItem('program').title('Radio programs'),
      S.documentTypeListItem('author').title('Authors'),
      S.documentTypeListItem('tag').title('Tags'),
      S.divider(),
      S.documentTypeListItem('inquiry').title('Inquiries'),
      S.documentTypeListItem('subscriber').title('Subscribers'),
    ])
