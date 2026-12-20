'use client'

import { useEffect, useState } from 'react'
import useSWR, { mutate } from 'swr'
import {
  listActivities,
  listClients,
  listAllMilestones,
  listMilestones,
  listPayments,
  listProjectActivities,
  listProjectNotes,
  listProjects,
  listTimelineEvents,
  listAllTimelineEvents,
  getProject,
} from '@/lib/repo'
import { blobToObjectUrl, getStoredImage } from '@/lib/images'
import type {
  Activity,
  Client,
  Milestone,
  Payment,
  Project,
  ProjectNote,
  TimelineEvent,
} from '@/lib/types'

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

export function usePayments() {
  return useSWR<Payment[]>('payments', listPayments)
}

export function useActivities(limit = 20) {
  return useSWR<Activity[]>(`activities:${limit}`, () => listActivities(limit))
}

export function useTimelineEvents(projectId: string | undefined) {
  return useSWR<TimelineEvent[]>(
    projectId ? `timeline:${projectId}` : null,
    () => listTimelineEvents(projectId!),
  )
}

export function useAllTimelineEvents() {
  return useSWR<TimelineEvent[]>('all-timeline-events', listAllTimelineEvents)
}

export function useAllMilestones() {
  return useSWR<Milestone[]>('all-milestones', listAllMilestones)
}

export function useMilestones(projectId: string | undefined) {
  return useSWR<Milestone[]>(
    projectId ? `milestones:${projectId}` : null,
    () => listMilestones(projectId!),
  )
}

export function useProjectNotes(projectId: string | undefined) {
  return useSWR<ProjectNote[]>(
    projectId ? `pnotes:${projectId}` : null,
    () => listProjectNotes(projectId!),
  )
}

export function useProjectActivities(projectId: string | undefined) {
  return useSWR<Activity[]>(
    projectId ? `pactivities:${projectId}` : null,
    () => listProjectActivities(projectId!),
  )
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
