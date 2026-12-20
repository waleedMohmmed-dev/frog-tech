'use client'

import { generateId } from '@/lib/utils'
import { deleteOne, getOne, putOne } from '@/lib/db'
import type { StoredImage } from '@/lib/types'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB

export async function saveImage(input: {
  blob: Blob
  name: string
  projectId?: string
}): Promise<StoredImage> {
  const image: StoredImage = {
    id: generateId('img'),
    projectId: input.projectId,
    name: input.name,
    mimeType: input.blob.type || 'application/octet-stream',
    size: input.blob.size,
    blob: input.blob,
    createdAt: new Date().toISOString(),
  }
  await putOne<StoredImage>('images', image)
  return image
}

export async function linkImageToProject(imageId: string, projectId: string): Promise<void> {
  const img = await getOne<StoredImage>('images', imageId)
  if (img) await putOne<StoredImage>('images', { ...img, projectId })
}

export async function getStoredImage(id: string): Promise<StoredImage | undefined> {
  return getOne<StoredImage>('images', id)
}

export async function deleteStoredImage(id: string): Promise<void> {
  await deleteOne('images', id)
}

export function blobToObjectUrl(blob: Blob): string {
  return URL.createObjectURL(blob)
}

export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

export function urlHost(raw?: string): string {
  if (!raw) return ''
  try {
    return new URL(raw).hostname.replace(/^www\./, '')
  } catch {
    return raw
  }
}
