'use client'

import {
  bulkPut,
  clearStore,
  getAll,
  getSetting,
  openDB,
  putOne,
  type StoreName,
} from '@/lib/db'
import type {
  Activity,
  AppSettings,
  Client,
  Milestone,
  OwnerAuthRecord,
  Payment,
  Project,
  ProjectNote,
  StoredImage,
  TimelineEvent,
} from '@/lib/types'

export const BACKUP_FORMAT = 'pwms-backup'
export const BACKUP_VERSION = 2
export const APP_VERSION = '0.1.0'

export interface BackupImageRecord {
  id: string
  projectId?: string
  name: string
  mimeType: string
  size: number
  createdAt: string
  dataUrl: string
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  appVersion: string
  createdAt: string
  data: {
    clients: Client[]
    projects: Project[]
    payments: Payment[]
    activities: Activity[]
    timelineEvents: TimelineEvent[]
    milestones: Milestone[]
    projectNotes: ProjectNote[]
    settings: Record<string, unknown>
    meta: Record<string, unknown>
  }
  images: BackupImageRecord[]
}

export interface BackupSummary {
  createdAt: string
  appVersion: string
  version: number
  counts: {
    clients: number
    projects: number
    payments: number
    activities: number
    timelineEvents: number
    milestones: number
    projectNotes: number
    images: number
    settings: number
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(dataUrl: string, mimeType: string): Blob {
  const [header, base64] = dataUrl.split(',')
  if (!base64 || !header.startsWith('data:')) {
    throw new Error('Invalid image data in backup.')
  }
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' })
}

export async function createBackup(): Promise<{ file: BackupFile; summary: BackupSummary }> {
  const [
    clients,
    projects,
    payments,
    activities,
    timelineEvents,
    milestones,
    projectNotes,
    images,
  ] = await Promise.all([
    getAll<Client>('clients'),
    getAll<Project>('projects'),
    getAll<Payment>('payments'),
    getAll<Activity>('activities'),
    getAll<TimelineEvent>('timelineEvents'),
    getAll<Milestone>('milestones'),
    getAll<ProjectNote>('projectNotes'),
    getAll<StoredImage>('images'),
  ])

  const db = await openDB()
  const settingsRecords = await new Promise<{ key: string; value: unknown }[]>(
    (resolve, reject) => {
      const tx = db.transaction('settings', 'readonly')
      const req = tx.objectStore('settings').getAll()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    },
  )
  const metaRecords = await new Promise<{ key: string; value: unknown }[]>(
    (resolve, reject) => {
      const tx = db.transaction('meta', 'readonly')
      const req = tx.objectStore('meta').getAll()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    },
  )

  const settings: Record<string, unknown> = {}
  for (const r of settingsRecords) settings[r.key] = r.value
  const meta: Record<string, unknown> = {}
  for (const r of metaRecords) meta[r.key] = r.value

  const imageRecords: BackupImageRecord[] = []
  for (const img of images) {
    imageRecords.push({
      id: img.id,
      projectId: img.projectId,
      name: img.name,
      mimeType: img.mimeType,
      size: img.size,
      createdAt: img.createdAt,
      dataUrl: await blobToDataUrl(img.blob),
    })
  }

  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    appVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    data: {
      clients,
      projects,
      payments,
      activities,
      timelineEvents,
      milestones,
      projectNotes,
      settings,
      meta,
    },
    images: imageRecords,
  }

  const summary: BackupSummary = {
    createdAt: file.createdAt,
    appVersion: APP_VERSION,
    version: BACKUP_VERSION,
    counts: {
      clients: clients.length,
      projects: projects.length,
      payments: payments.length,
      activities: activities.length,
      timelineEvents: timelineEvents.length,
      milestones: milestones.length,
      projectNotes: projectNotes.length,
      images: imageRecords.length,
      settings: settingsRecords.length,
    },
  }

  return { file, summary }
}

export function downloadBackup(file: BackupFile): void {
  const json = JSON.stringify(file)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = file.createdAt.replace(/[:.]/g, '-').slice(0, 19)
  a.href = url
  a.download = `pwms-backup-${stamp}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function validateBackup(parsed: unknown): BackupFile {
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('ملف النسخة الاحتياطية غير صالح.')
  }
  const candidate = parsed as Partial<BackupFile>
  if (candidate.format !== BACKUP_FORMAT) {
    throw new Error('هذا الملف ليس نسخة احتياطية صالحة من هذا التطبيق.')
  }
  if (
    typeof candidate.version !== 'number' ||
    candidate.version < 1 ||
    candidate.version > BACKUP_VERSION
  ) {
    throw new Error('إصدار ملف النسخة الاحتياطية غير مدعوم.')
  }
  const data = candidate.data as Record<string, unknown> | undefined
  if (
    typeof data !== 'object' ||
    data === null ||
    !Array.isArray(data.clients) ||
    !Array.isArray(data.projects) ||
    !Array.isArray(data.payments) ||
    !Array.isArray(data.activities) ||
    typeof data.settings !== 'object' ||
    data.settings === null ||
    typeof data.meta !== 'object' ||
    data.meta === null
  ) {
    throw new Error('بنية بيانات النسخة الاحتياطية تالفة.')
  }
  // v1 backups predate timeline/milestones/notes — normalize to empty arrays.
  const normalized = candidate as BackupFile
  normalized.data.timelineEvents ??= []
  normalized.data.milestones ??= []
  normalized.data.projectNotes ??= []
  // Legacy payment statuses ('paid'/'partial') map to 'confirmed';
  // unknown future statuses are kept as-is for forward safety.
  for (const p of normalized.data.payments) {
    const s = (p as { status?: string }).status
    if (s === 'paid' || s === 'partial') {
      ;(p as { status: string }).status = 'confirmed'
    }
  }
  if (!Array.isArray(candidate.images)) {
    throw new Error('قسم الصور في النسخة الاحتياطية مفقود.')
  }
  for (const img of candidate.images) {
    if (
      typeof img !== 'object' ||
      img === null ||
      typeof img.id !== 'string' ||
      typeof img.dataUrl !== 'string'
    ) {
      throw new Error('سجل صورة تالف في النسخة الاحتياطية.')
    }
  }
  return candidate as BackupFile
}

const RESTORE_STORES: StoreName[] = [
  'clients',
  'projects',
  'payments',
  'activities',
  'timelineEvents',
  'milestones',
  'projectNotes',
  'images',
  'settings',
  'meta',
]

export async function restoreBackup(file: BackupFile): Promise<void> {
  // Stage everything, then commit per-store. Each store clear+bulkPut runs in
  // one transaction so a failure mid-restore leaves that store untouched.
  for (const store of RESTORE_STORES) {
    await clearStore(store)
  }

  await bulkPut<Client>('clients', file.data.clients)
  await bulkPut<Project>('projects', file.data.projects)
  await bulkPut<Payment>('payments', file.data.payments)
  await bulkPut<Activity>('activities', file.data.activities)
  await bulkPut<TimelineEvent>('timelineEvents', file.data.timelineEvents)
  await bulkPut<Milestone>('milestones', file.data.milestones)
  await bulkPut<ProjectNote>('projectNotes', file.data.projectNotes)

  for (const [key, value] of Object.entries(file.data.settings)) {
    await putOne('settings', { key, value })
  }
  for (const [key, value] of Object.entries(file.data.meta)) {
    await putOne('meta', { key, value })
  }

  const images: StoredImage[] = file.images.map((img) => ({
    id: img.id,
    projectId: img.projectId,
    name: img.name,
    mimeType: img.mimeType,
    size: img.size,
    blob: dataUrlToBlob(img.dataUrl, img.mimeType),
    createdAt: img.createdAt,
  }))
  await bulkPut<StoredImage>('images', images)
}

export async function getStorageStats(): Promise<{ usedBytes: number; entries: number }> {
  // navigator.storage.estimate() gives a best-effort figure for the origin.
  try {
    const estimate = await navigator.storage.estimate()
    const usageDetails = (estimate as { usageDetails?: Record<string, number> }).usageDetails
    return {
      usedBytes: estimate.usage ?? 0,
      entries: usageDetails ? Object.keys(usageDetails).length : 0,
    }
  } catch {
    return { usedBytes: 0, entries: 0 }
  }
}
