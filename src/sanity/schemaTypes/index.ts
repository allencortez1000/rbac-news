import type { SchemaTypeDefinition } from 'sanity'
import { article } from './article'
import { audioBlock, body, embedBlock, gallery, imageBlock, pullquote, videoBlock } from './body'
import { inquiry, subscriber } from './inbox'
import { heroImage, houseAd, social } from './objects'
import { author, tag } from './people'
import { program } from './program'
import { liveStatus, siteSettings } from './site'

export const schemaTypes: SchemaTypeDefinition[] = [
  article,
  author,
  tag,
  program,
  liveStatus,
  siteSettings,
  inquiry,
  subscriber,
  body,
  imageBlock,
  videoBlock,
  audioBlock,
  embedBlock,
  pullquote,
  gallery,
  heroImage,
  social,
  houseAd,
]
