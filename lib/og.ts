'use client'

export interface OgPreviewResult {
  imageUrl: string
  title?: string
  found: boolean
}

const OG_IMAGE_KEYS = [
  'og:image:secure_url',
  'og:image:url',
  'og:image',
  'twitter:image',
  'twitter:image:src',
]

function extractMeta(html: string, key: string): string | undefined {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${key}["']`, 'i'),
    new RegExp(`<meta[^>]+name=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${key}["']`, 'i'),
  ]
  for (const re of patterns) {
    const m = html.match(re)
    if (m?.[1]) return m[1].trim()
  }
  return undefined
}

function extractTitle(html: string): string | undefined {
  const m =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<title[^>]*>([^<]+)<\/title>/i)
  return m?.[1]?.trim()
}

/**
 * Attempts to fetch a page's Open Graph / Twitter Card preview image.
 *
 * Browser limitation: this uses a plain CORS fetch, so it only succeeds for
 * sites that send permissive CORS headers (or same-origin). Most websites will
 * fail — callers must handle `found: false` gracefully and offer manual upload.
 */
export async function fetchOgPreview(pageUrl: string): Promise<OgPreviewResult> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(pageUrl, {
      signal: controller.signal,
      headers: { Accept: 'text/html' },
      credentials: 'omit',
    })
    if (!res.ok) return { imageUrl: '', found: false }
    const html = (await res.text()).slice(0, 300_000)

    let image: string | undefined
    for (const key of OG_IMAGE_KEYS) {
      image = extractMeta(html, key)
      if (image) break
    }
    if (!image) return { imageUrl: '', found: false, title: extractTitle(html) }

    try {
      const absolute = new URL(image, pageUrl).toString()
      return { imageUrl: absolute, found: true, title: extractTitle(html) }
    } catch {
      return { imageUrl: '', found: false }
    }
  } catch {
    return { imageUrl: '', found: false }
  } finally {
    clearTimeout(timeout)
  }
}
