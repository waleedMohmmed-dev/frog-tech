'use client'

import { generateId } from '@/lib/utils'
import { deleteOne, getAll, getOne, putOne, type StoreName } from '@/lib/db'
import { PROJECT_STATUS_LABELS } from '@/lib/types'
import type {
  Activity,
  Client,
  Payment,
  Project,
  ProjectStatus,
  StoredImage,
} from '@/lib/types'

// ---------- Generic helpers ----------

export async function listAll<T>(store: StoreName): Promise<T[]> {
  return getAll<T>(store)
}

async function addActivity(entry: Omit<Activity, 'id' | 'createdAt'>): Promise<void> {
  const activity: Activity = {
    ...entry,
    id: generateId('act'),
    createdAt: new Date().toISOString(),
  }
  await putOne<Activity>('activities', activity)
}

// ---------- Clients ----------

export async function listClients(): Promise<Client[]> {
  const clients = await getAll<Client>('clients')
  return clients.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getClient(id: string): Promise<Client | undefined> {
  return getOne<Client>('clients', id)
}

export async function createClient(input: {
  name: string
  companyName?: string
  email?: string
  phone?: string
  address?: string
  notes?: string
}): Promise<Client> {
  const now = new Date().toISOString()
  const client: Client = {
    id: generateId('cli'),
    name: input.name.trim(),
    companyName: input.companyName?.trim() || undefined,
    email: input.email?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    address: input.address?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }
  await putOne<Client>('clients', client)
  await addActivity({
    type: 'client_created',
    message: `تمت إضافة العميل «${client.name}»`,
    clientId: client.id,
  })
  return client
}

export async function updateClient(id: string, input: Partial<Omit<Client, 'id' | 'createdAt'>>): Promise<void> {
  const existing = await getOne<Client>('clients', id)
  if (!existing) throw new Error('Client not found')
  const updated: Client = {
    ...existing,
    ...input,
    name: input.name?.trim() ?? existing.name,
    updatedAt: new Date().toISOString(),
  }
  await putOne<Client>('clients', updated)
  await addActivity({
    type: 'client_updated',
    message: `تم تحديث بيانات العميل «${updated.name}»`,
    clientId: id,
  })
}

export class ClientHasProjectsError extends Error {
  constructor(public projectCount: number) {
    super(`CLIENT_HAS_PROJECTS:${projectCount}`)
  }
}

/**
 * Deletes a client. By default refuses when projects are linked.
 * With `removeAssociations: true`, unlinks all projects first — project
 * records are preserved and keep their clientName snapshot.
 */
export async function deleteClient(
  id: string,
  options: { removeAssociations?: boolean } = {},
): Promise<void> {
  const projects = await getAll<Project>('projects')
  const linked = projects.filter((p) => p.clientId === id)
  if (linked.length > 0 && !options.removeAssociations) {
    throw new ClientHasProjectsError(linked.length)
  }
  if (linked.length > 0) {
    const client = await getOne<Client>('clients', id)
    for (const p of linked) {
      await putOne<Project>('projects', {
        ...p,
        clientId: undefined,
        clientName: p.clientName ?? client?.name,
        updatedAt: new Date().toISOString(),
      })
    }
  }
  await deleteOne('clients', id)
  await addActivity({
    type: 'client_deleted',
    message: `تم حذف عميل${linked.length ? ` وفك ارتباط ${linked.length} مشروع` : ''}`,
    clientId: id,
  })
}

/**
 * Safe name-matching migration: links projects that have NO clientId but
 * whose clientName exactly matches this client's name. Exact match only —
 * never merges ambiguous identities. Returns number of linked projects.
 */
export async function linkProjectsByExactName(client: Client): Promise<number> {
  const projects = await getAll<Project>('projects')
  const target = client.name.trim().toLowerCase()
  let linked = 0
  for (const p of projects) {
    if (p.clientId) continue
    if ((p.clientName ?? '').trim().toLowerCase() === target) {
      await putOne<Project>('projects', {
        ...p,
        clientId: client.id,
        updatedAt: new Date().toISOString(),
      })
      linked++
    }
  }
  if (linked > 0) {
    await addActivity({
      type: 'client_linked',
      message: `تم ربط ${linked} مشروع بالعميل «${client.name}»`,
      clientId: client.id,
    })
  }
  return linked
}

/** Projects whose clientName text matches but aren't linked yet. */
export function findUnlinkedNameMatches(client: Client, projects: Project[]): Project[] {
  const target = client.name.trim().toLowerCase()
  return projects.filter(
    (p) => !p.clientId && (p.clientName ?? '').trim().toLowerCase() === target,
  )
}

// ---------- Projects ----------

export async function listProjects(): Promise<Project[]> {
  const projects = await getAll<Project>('projects')
  return projects.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getProject(id: string): Promise<Project | undefined> {
  return getOne<Project>('projects', id)
}

export function projectClientName(
  project: Project,
  clients: Client[],
): string {
  if (project.clientId) {
    const linked = clients.find((c) => c.id === project.clientId)
    if (linked) return linked.name
  }
  return project.clientName ?? '—'
}

export async function createProject(input: {
  name: string
  clientId?: string
  clientName?: string
  websiteUrl?: string
  previewImageUrl?: string
  description?: string
  category?: string
  startDate?: string
  completionDate?: string
  status?: ProjectStatus
  progress?: number
  price?: number
  currency?: string
  notes?: string
  imageId?: string
}): Promise<Project> {
  const now = new Date().toISOString()
  const project: Project = {
    id: generateId('prj'),
    name: input.name.trim(),
    clientId: input.clientId || undefined,
    clientName: input.clientName?.trim() || undefined,
    websiteUrl: input.websiteUrl?.trim() || undefined,
    previewImageUrl: input.previewImageUrl?.trim() || undefined,
    description: input.description?.trim() || undefined,
    category: input.category?.trim() || undefined,
    startDate: input.startDate || undefined,
    completionDate: input.completionDate || undefined,
    status: input.status ?? 'in_progress',
    progress: input.progress,
    price: input.price,
    currency: input.currency,
    notes: input.notes?.trim() || undefined,
    imageId: input.imageId || undefined,
    createdAt: now,
    updatedAt: now,
  }
  await putOne<Project>('projects', project)
  await syncProjectPricePayment(project)
  await addActivity({
    type: 'project_created',
    message: `تمت إضافة المشروع «${project.name}»`,
    projectId: project.id,
    clientId: project.clientId,
  })
  return project
}

export async function updateProject(id: string, input: Partial<Omit<Project, 'id' | 'createdAt'>>): Promise<void> {
  const existing = await getOne<Project>('projects', id)
  if (!existing) throw new Error('Project not found')
  const updated: Project = {
    ...existing,
    ...input,
    name: input.name?.trim() ?? existing.name,
    updatedAt: new Date().toISOString(),
  }
  await putOne<Project>('projects', updated)
  await syncProjectPricePayment(updated)
  if (input.status && input.status !== existing.status) {
    await addActivity({
      type: 'project_status',
      message: `تغيّرت حالة المشروع «${updated.name}» إلى «${PROJECT_STATUS_LABELS[input.status]}»`,
      projectId: id,
      clientId: updated.clientId,
    })
  }
  if (input.clientId !== undefined && input.clientId !== existing.clientId) {
    await addActivity({
      type: 'client_changed',
      message: `تغيّر عميل المشروع «${updated.name}»`,
      projectId: id,
      clientId: updated.clientId,
    })
  }
}

/**
 * Deletes a project and all of its dependent records (images, payments,
 * timeline events, milestones, notes, activities). Confirmed by the caller.
 */
export async function deleteProject(id: string): Promise<void> {
  const images = await getAll<StoredImage>('images')
  for (const img of images.filter((i) => i.projectId === id)) {
    await deleteOne('images', img.id)
  }
  for (const store of [
    'payments',
    'timelineEvents',
    'milestones',
    'projectNotes',
    'activities',
  ] as const) {
    const records = await getAll<{ id: string; projectId?: string }>(store)
    for (const r of records.filter((r) => r.projectId === id)) {
      await deleteOne(store, r.id)
    }
  }
  await deleteOne('projects', id)
  await addActivity({ type: 'project_deleted', message: `تم حذف مشروع`, projectId: id })
}

// ---------- Payments (read-only legacy data) ----------

/** All payment records, newest first. Legacy statuses 'paid'/'partial' count as confirmed. */
export function isConfirmedPayment(p: Pick<Payment, 'status'>): boolean {
  const s = p.status as string
  return s === 'confirmed' || s === 'paid' || s === 'partial'
}

export async function listPayments(): Promise<Payment[]> {
  const payments = await getAll<Payment>('payments')
  return payments.sort((a, b) => b.date.localeCompare(a.date))
}

// ---------- Project price → payment sync ----------

/**
 * Every project with a price gets exactly one mirrored Payment record
 * (id `pay_price_<projectId>`, source 'project_price') so the Money page
 * reflects project prices automatically. The mirror is updated whenever
 * the project is saved and removed when the price is cleared or the
 * project is cancelled. Manual/legacy payments are never touched.
 */
async function syncProjectPricePayment(project: Project): Promise<void> {
  const id = `pay_price_${project.id}`
  const existing = await getOne<Payment>('payments', id)
  const hasPrice =
    project.status !== 'cancelled' &&
    typeof project.price === 'number' &&
    project.price > 0

  if (!hasPrice) {
    if (existing) await deleteOne('payments', id)
    return
  }

  const now = new Date().toISOString()
  await putOne<Payment>('payments', {
    id,
    projectId: project.id,
    clientId: project.clientId,
    amount: project.price!,
    currency: project.currency ?? 'EGP',
    method: 'other',
    status: 'confirmed',
    date: project.startDate ?? project.createdAt.slice(0, 10),
    note: 'سعر المشروع',
    source: 'project_price',
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  })
}

/** Reconciles price mirrors for all projects — used to migrate legacy data. */
export async function syncProjectPricePayments(): Promise<void> {
  const projects = await getAll<Project>('projects')
  for (const p of projects) {
    await syncProjectPricePayment(p)
  }
}
