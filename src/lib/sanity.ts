import { createClient } from '@sanity/client'

// Sanity project ID i dataset jsou veřejné (vidět v každé CDN URL) → bezpečný
// fallback, aby build nezávisel na env proměnné v CI prostředí (Cloudflare).
const projectId = import.meta.env.PUBLIC_SANITY_PROJECT_ID || 'wgpoci6t'
const dataset   = import.meta.env.PUBLIC_SANITY_DATASET || 'production'

// V `npm run dev` čte web i drafty (náhled před publikací); produkční build jen publikovaná data.
const devToken = import.meta.env.DEV ? import.meta.env.SANITY_WRITE_TOKEN : undefined

export const client = createClient({
  projectId,
  dataset,
  apiVersion: '2024-01-01',
  // Bez CDN: build startuje hned po publikaci a CDN v tu chvíli může vracet starou verzi.
  useCdn: false,
  ...(devToken && { token: devToken, perspective: 'previewDrafts' as const }),
})

export const previewClient = createClient({
  projectId,
  dataset,
  apiVersion: '2024-01-01',
  useCdn: false,
  stega: {
    enabled: true,
    studioUrl: 'https://slant.sanity.studio',
  },
})

// Vrátí správný klient podle kontextu
export function getClient(preview = false) {
  return preview ? previewClient : client
}
