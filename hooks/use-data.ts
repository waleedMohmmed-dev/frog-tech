'use client'

import { useEffect, useState } from 'react'
import useSWR, { mutate } from 'swr'
import {
  getClient,
  getProject,
  listClients,
  listPayments,
  listProjects,
} from '@/lib/repo'
import { blobToObjectUrl, getStoredImage } from '@/lib/images'
import type { Client, Payment, Project } from '@/lib/types'

export function useProjects() {
  return useSWR<Project[]>('projects', listProjects)
}

export function useProject(id: string | undefined) {
  return useSWR<Project | null>(id ? `project:${id}` : null, async () => {
    const p = await getProject(id!)
    return p ?? null
  })
}

export function useClients() {
  return useSWR<Client[]>('clients', listClients)
}

export function useClient(id: string | undefined) {
  return useSWR<Client | null>(id ? `client:${id}` : null, async () => {
    const c = await getClient(id!)
    return c ?? null
  })
}

export function usePayments() {
  return useSWR<Payment[]>('payments', listPayments)
}

export function useImageUrl(imageId: string | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!imageId) {
      setUrl(null)
      return
    }
    let objectUrl: string | null = null
    let cancelled = false
    void getStoredImage(imageId).then((img) => {
      if (cancelled || !img) return
      objectUrl = blobToObjectUrl(img.blob)
      setUrl(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [imageId])
  return url
}

export function revalidateAll() {
  return mutate(() => true)
}

export function revalidateProjects() {
  return mutate((key) => typeof key === 'string' && key.startsWith('project'))
}
