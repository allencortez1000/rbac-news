import type { IllustrationName } from '@/components/ui/Illustration'

/** RBAC's services, as listed on its official site (rbacnews.com), with a drawing for each. */
export const SERVICES: { title: string; icon: IllustrationName }[] = [
  { title: 'Online Radio Program', icon: 'broadcast' },
  { title: 'Online Radio Advertising', icon: 'program' },
  { title: 'Digital Advertising', icon: 'digital' },
  { title: 'Public Relations and Media Support', icon: 'pr' },
  { title: 'Corporate & Government Information Campaigns', icon: 'campaign' },
]
