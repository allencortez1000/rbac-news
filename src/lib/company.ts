import companyJson from '@/content/company/company.json'
import policyJson from '@/content/company/editorial-policy.json'

/** RBAC's company profile, from the company's own document (reference/company/company-profile.docx). */
export interface Company {
  legalName: string
  shortName: string
  brand: string
  overview: string[]
  vision: string
  mission: string[]
  services: { title: string; lead?: string; items: string[] }[]
  coverage: { primary: string[]; expansion: string[] }
  values: string[]
  organization: { department: string; roles: { role: string; people: string[] }[] }[]
  registration: { companyName: string; type: string; country: string }
  ethics: string
  offices: { name: string; address: string; email: string; phone: string }[]
  socials: { platform: string; handle: string; url: string | null }[]
}

export type PolicyBlock = { type: 'p'; text: string } | { type: 'h3'; text: string } | { type: 'ul' | 'ol'; items: string[] }

/** The Editorial, Confidentiality, and Exclusivity Policy, word for word (reference/company/build-policy.py). */
export interface EditorialPolicy {
  heading: string[]
  policyNo: string
  effective: string
  approvedBy: string
  appliesTo: string
  signature: string[]
  sections: { title: string; blocks: PolicyBlock[] }[]
}

export const company = companyJson as Company
export const editorialPolicy = policyJson as unknown as EditorialPolicy

/** "ORVEN F. RABINO" → "Orven F. Rabino" */
export function titleCase(text: string): string {
  return text.toLowerCase().replace(/(^|[\s.-])([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
}

/** "I. PURPOSE" → { number: "I", title: "Purpose" } */
export function sectionTitle(title: string): { number: string; title: string } {
  const match = title.match(/^([IVXL]+)\.\s+(.*)$/)
  const words = (match ? match[2] : title).toLowerCase().split(' ')
  const small = new Set(['and', 'of', 'on', 'to', 'the', 'or', 'for', 'in'])
  const text = words.map((w, i) => (i > 0 && small.has(w) ? w : w === 'rbac' ? 'RBAC' : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
  return { number: match ? match[1] : '', title: text }
}
