import { notFound } from 'next/navigation'

// Paths no route matches end up here, so the 404 renders inside the site layout.
export default function UnknownPage() {
  notFound()
}
