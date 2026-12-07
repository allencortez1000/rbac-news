import type { IllustrationName } from '@/components/ui/Illustration'

/** RBAC's six services, as listed on /about and /advertise. */
export const SERVICES: { title: string; icon: IllustrationName; description: string }[] = [
  {
    title: 'Multi-platform online radio broadcasting',
    icon: 'broadcast',
    description: 'Six daily programs streamed online, Monday to Saturday, 6 AM to 10 PM.',
  },
  {
    title: 'Online radio programs and advertising',
    icon: 'program',
    description: 'Spots, live reads, segment sponsorships and branded programs.',
  },
  {
    title: 'Digital advertising',
    icon: 'digital',
    description: 'House-ad slots on rbacnews.com, sponsored stories and social campaigns.',
  },
  {
    title: 'Public relations and media support',
    icon: 'pr',
    description: 'Press releases, media relations and coverage planning for launches and events.',
  },
  {
    title: 'Corporate and government information campaigns',
    icon: 'campaign',
    description: 'Public-information campaigns designed, produced and broadcast end to end.',
  },
  {
    title: 'Entertainment and documentaries',
    icon: 'film',
    description: 'Original films, live sessions and branded content with the RBAC Documentaries team.',
  },
]
