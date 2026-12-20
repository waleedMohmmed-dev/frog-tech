'use client'

import { generateId, todayISODate } from '@/lib/utils'
import { deleteOne, getAll, getOne, putOne, type StoreName } from '@/lib/db'
import { PROJECT_STATUS_LABELS } from '@/lib/types'
import { isConfirmedPayment, toMinor } from '@/lib/finance'
import type {
  Activity,
  Client,
  Milestone,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Project,
  ProjectNote,
  ProjectStatus,
  StoredImage,
  TimelineEvent,
  TimelineEventType,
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

async function addTimelineEvent(entry: {
  projectId: string
  title: string
  type: TimelineEventType
  description?: string
  eventDate?: string
}): Promise<void> {
  const now = new Date().toISOString()
  const event: TimelineEvent = {
    id: generateId('evt'),
    projectId: entry.projectId,
    title: entry.title,
    description: entry.description,
    type: entry.type,
    eventDate: entry.eventDate ?? now,
    createdAt: now,
  }
  await putOne<TimelineEvent>('timelineEvents', event)
}

async function listByProject<T extends { projectId: string }>(
  store: StoreName,
  projectId: string,
): Promise<T[]> {
  const all = await getAll<T>(store)
  return all
    .filter((r) => r.projectId === projectId)
    .sort((a, b) => {
      const aDate = (a as { createdAt?: string }).createdAt ?? ''
      const bDate = (b as { createdAt?: string }).createdAt ?? ''
      return bDate.localeCompare(aDate)
    })
}

// ---------- Clients ----------

export async function listClients(): Promise<Client[]> {
  const clients = await getAll<Client>('clients')
  return clients.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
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

/** Projects linked to a client. */
export async function clientProjects(clientId: string): Promise<Project[]> {
  const projects = await getAll<Project>('projects')
  return projects.filter((p) => p.clientId === clientId)
}

export interface ClientStats {
  total: number
  completed: number
  inProgress: number
  onHold: number
  cancelled: number
}

export function computeClientStats(projects: Project[]): ClientStats {
  return {
    total: projects.length,
    completed: projects.filter((p) => p.status === 'completed').length,
    inProgress: projects.filter((p) => p.status === 'in_progress').length,
    onHold: projects.filter((p) => p.status === 'on_hold').length,
    cancelled: projects.filter((p) => p.status === 'cancelled').length,
  }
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
  await addActivity({
    type: 'project_created',
    message: `تمت إضافة المشروع «${project.name}»`,
    projectId: project.id,
    clientId: project.clientId,
  })
  await addTimelineEvent({
    projectId: project.id,
    title: 'تم إنشاء المشروع',
    type: 'project_created',
    description: project.name,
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
  if (input.status && input.status !== existing.status) {
    await addActivity({
      type: 'project_status',
      message: `تغيّرت حالة المشروع «${updated.name}»`,
      projectId: id,
      clientId: updated.clientId,
    })
    await addTimelineEvent({
      projectId: id,
      title:
        input.status === 'completed'
          ? 'اكتمل المشروع'
          : `تغيّرت الحالة إلى «${PROJECT_STATUS_LABELS[input.status]}»`,
      type: input.status === 'completed' ? 'project_completed' : 'status_changed',
      description: `من «${PROJECT_STATUS_LABELS[existing.status]}» إلى «${PROJECT_STATUS_LABELS[input.status]}»`,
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

export class ProjectHasPaymentsError extends Error {
  constructor(public paymentCount: number) {
    super(`PROJECT_HAS_PAYMENTS:${paymentCount}`)
  }
}

/**
 * Deletes a project. Refuses when payment records exist so financial
 * history is never silently destroyed — delete payments first.
 */
export async function deleteProject(id: string): Promise<void> {
  const projectPayments = (await listPayments()).filter((p) => p.projectId === id)
  if (projectPayments.length > 0) {
    throw new ProjectHasPaymentsError(projectPayments.length)
  }
  const images = await getAll<StoredImage>('images')
  for (const img of images.filter((i) => i.projectId === id)) {
    await deleteOne('images', img.id)
  }
  for (const store of ['timelineEvents', 'milestones', 'projectNotes', 'activities'] as const) {
    const records = await getAll<{ id: string; projectId?: string }>(store)
    for (const r of records.filter((r) => r.projectId === id)) {
      await deleteOne(store, r.id)
    }
  }
  await deleteOne('projects', id)
  await addActivity({ type: 'project_deleted', message: `تم حذف مشروع`, projectId: id })
}

// ---------- Payments ----------

const PAYMENT_METHODS: PaymentMethod[] = [
  'cash',
  'bank_transfer',
  'instapay',
  'vodafone_cash',
  'card',
  'other',
]
const PAYMENT_STATUSES: PaymentStatus[] = ['confirmed', 'pending', 'cancelled']

export interface PaymentInput {
  projectId: string
  amount: number
  currency?: string
  method: PaymentMethod
  status: PaymentStatus
  date: string
  referenceNumber?: string
  note?: string
}

function validatePaymentInput(input: PaymentInput, project?: Project): void {
  if (!input.projectId) throw new Error('يجب ربط الدفعة بمشروع')
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('مبلغ الدفعة يجب أن يكون أكبر من صفر')
  }
  if (!input.date || Number.isNaN(Date.parse(input.date))) {
    throw new Error('تاريخ الدفعة غير صالح')
  }
  if (!PAYMENT_METHODS.includes(input.method)) throw new Error('طريقة الدفع غير صالحة')
  if (!PAYMENT_STATUSES.includes(input.status)) throw new Error('حالة الدفعة غير صالحة')
  if (input.currency && !/^[A-Z]{3}$/.test(input.currency)) {
    throw new Error('رمز العملة غير صالح')
  }
  void project
}

export async function listPayments(): Promise<Payment[]> {
  const payments = await getAll<Payment>('payments')
  return payments.sort((a, b) => b.date.localeCompare(a.date))
}

export async function listProjectPayments(projectId: string): Promise<Payment[]> {
  const payments = await getAll<Payment>('payments')
  return payments
    .filter((p) => p.projectId === projectId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export async function createPayment(input: PaymentInput): Promise<Payment> {
  const project = await getOne<Project>('projects', input.projectId)
  if (!project) throw new Error('المشروع غير موجود')
  validatePaymentInput(input, project)
  const now = new Date().toISOString()
  const payment: Payment = {
    id: generateId('pay'),
    projectId: input.projectId,
    clientId: project.clientId,
    amount: Math.round(input.amount * 100) / 100,
    currency: input.currency ?? project.currency ?? 'EGP',
    method: input.method,
    status: input.status,
    date: input.date,
    referenceNumber: input.referenceNumber?.trim() || undefined,
    note: input.note?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }
  await putOne<Payment>('payments', payment)
  const projectName = project.name
  await addActivity({
    type: 'payment_added',
    message: `دفعة ${payment.status === 'confirmed' ? 'مؤكدة' : payment.status === 'pending' ? 'معلّقة' : 'ملغاة'} بمبلغ ${payment.amount} ${payment.currency} للمشروع «${projectName}»`,
    projectId: project.id,
    clientId: project.clientId,
  })
  return payment
}

export async function updatePayment(id: string, input: Partial<PaymentInput>): Promise<void> {
  const existing = await getOne<Payment>('payments', id)
  if (!existing) throw new Error('الدفعة غير موجودة')
  const merged: PaymentInput = {
    projectId: input.projectId ?? existing.projectId,
    amount: input.amount ?? existing.amount,
    currency: input.currency ?? existing.currency,
    method: input.method ?? existing.method,
    status: input.status ?? existing.status,
    date: input.date ?? existing.date,
    referenceNumber:
      input.referenceNumber !== undefined ? input.referenceNumber : existing.referenceNumber,
    note: input.note !== undefined ? input.note : existing.note,
  }
  const project = await getOne<Project>('projects', merged.projectId)
  if (!project) throw new Error('المشروع غير موجود')
  validatePaymentInput(merged, project)
  await putOne<Payment>('payments', {
    ...existing,
    ...merged,
    clientId: project.clientId,
    amount: Math.round(merged.amount * 100) / 100,
    updatedAt: new Date().toISOString(),
  })
  await addActivity({
    type: 'payment_updated',
    message: `تم تحديث دفعة للمشروع «${project.name}»`,
    projectId: project.id,
    clientId: project.clientId,
  })
}

export async function deletePayment(id: string): Promise<void> {
  const existing = await getOne<Payment>('payments', id)
  if (!existing) return
  await deleteOne('payments', id)
  const project = await getOne<Project>('projects', existing.projectId)
  await addActivity({
    type: 'payment_deleted',
    message: `تم حذف دفعة بمبلغ ${existing.amount} ${existing.currency} من «${project?.name ?? 'مشروع'}»`,
    projectId: existing.projectId,
    clientId: existing.clientId,
  })
}

/** Confirmed paid total in minor units for a project (optionally one currency). */
export async function projectPaidMinor(projectId: string): Promise<number> {
  const payments = await listProjectPayments(projectId)
  return payments
    .filter((p) => isConfirmedPayment(p))
    .reduce((acc, p) => acc + toMinor(p.amount), 0)
}

export async function listActivities(limit = 20): Promise<Activity[]> {
  const activities = await getAll<Activity>('activities')
  return activities
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
}

export async function listProjectActivities(projectId: string): Promise<Activity[]> {
  const activities = await getAll<Activity>('activities')
  return activities
    .filter((a) => a.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

// ---------- Project progress ----------

export async function updateProjectProgress(
  projectId: string,
  progress: number,
): Promise<void> {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)))
  const existing = await getOne<Project>('projects', projectId)
  if (!existing) throw new Error('Project not found')
  if ((existing.progress ?? 0) === clamped) return
  await putOne<Project>('projects', {
    ...existing,
    progress: clamped,
    updatedAt: new Date().toISOString(),
  })
  await addActivity({
    type: 'progress_updated',
    message: `تحديث تقدم «${existing.name}» إلى ${clamped}%`,
    projectId,
    clientId: existing.clientId,
  })
}

// ---------- Timeline events ----------

export async function listAllTimelineEvents(): Promise<TimelineEvent[]> {
  const events = await getAll<TimelineEvent>('timelineEvents')
  return events.sort((a, b) => a.eventDate.localeCompare(b.eventDate))
}

export async function listTimelineEvents(projectId: string): Promise<TimelineEvent[]> {
  const events = await listByProject<TimelineEvent>('timelineEvents', projectId)
  return events.sort((a, b) => b.eventDate.localeCompare(a.eventDate))
}

export async function createTimelineEvent(input: {
  projectId: string
  title: string
  type: TimelineEventType
  description?: string
  eventDate?: string
}): Promise<TimelineEvent> {
  const now = new Date().toISOString()
  const event: TimelineEvent = {
    id: generateId('evt'),
    projectId: input.projectId,
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    type: input.type,
    eventDate: input.eventDate || now,
    createdAt: now,
  }
  await putOne<TimelineEvent>('timelineEvents', event)
  const project = await getOne<Project>('projects', input.projectId)
  await addActivity({
    type: 'timeline_event',
    message: `حدث جديد في «${project?.name ?? 'مشروع'}»: ${event.title}`,
    projectId: input.projectId,
    clientId: project?.clientId,
  })
  return event
}

export async function updateTimelineEvent(
  id: string,
  input: Partial<Omit<TimelineEvent, 'id' | 'projectId' | 'createdAt'>>,
): Promise<void> {
  const existing = await getOne<TimelineEvent>('timelineEvents', id)
  if (!existing) throw new Error('Event not found')
  await putOne<TimelineEvent>('timelineEvents', {
    ...existing,
    ...input,
    title: input.title?.trim() ?? existing.title,
    updatedAt: new Date().toISOString(),
  })
}

export async function deleteTimelineEvent(id: string): Promise<void> {
  await deleteOne('timelineEvents', id)
}

// ---------- Milestones ----------

export async function listAllMilestones(): Promise<Milestone[]> {
  const milestones = await getAll<Milestone>('milestones')
  return milestones.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
}

export async function listMilestones(projectId: string): Promise<Milestone[]> {
  const milestones = await listByProject<Milestone>('milestones', projectId)
  return milestones.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
}

export async function createMilestone(input: {
  projectId: string
  title: string
  description?: string
  dueDate?: string
}): Promise<Milestone> {
  const now = new Date().toISOString()
  const milestone: Milestone = {
    id: generateId('ms'),
    projectId: input.projectId,
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    dueDate: input.dueDate || undefined,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  }
  await putOne<Milestone>('milestones', milestone)
  const project = await getOne<Project>('projects', input.projectId)
  await addActivity({
    type: 'milestone_created',
    message: `معلم جديد في «${project?.name ?? 'مشروع'}»: ${milestone.title}`,
    projectId: input.projectId,
    clientId: project?.clientId,
  })
  return milestone
}

export async function updateMilestone(
  id: string,
  input: Partial<Omit<Milestone, 'id' | 'projectId' | 'createdAt'>>,
): Promise<void> {
  const existing = await getOne<Milestone>('milestones', id)
  if (!existing) throw new Error('Milestone not found')
  const now = new Date().toISOString()
  const updated: Milestone = {
    ...existing,
    ...input,
    title: input.title?.trim() ?? existing.title,
    updatedAt: now,
  }
  if (input.status === 'completed' && existing.status !== 'completed') {
    updated.completedAt = now
  } else if (input.status === 'pending') {
    updated.completedAt = undefined
  }
  await putOne<Milestone>('milestones', updated)
  if (updated.status !== existing.status) {
    const project = await getOne<Project>('projects', existing.projectId)
    await addActivity({
      type: updated.status === 'completed' ? 'milestone_completed' : 'milestone_reopened',
      message: `${updated.status === 'completed' ? 'اكتمل' : 'أُعيد فتح'} معلم «${updated.title}» في «${project?.name ?? 'مشروع'}»`,
      projectId: existing.projectId,
      clientId: project?.clientId,
    })
    if (updated.status === 'completed') {
      await addTimelineEvent({
        projectId: existing.projectId,
        title: `اكتمل المعلم: ${updated.title}`,
        type: 'milestone_completed',
      })
    }
  }
}

export async function deleteMilestone(id: string): Promise<void> {
  await deleteOne('milestones', id)
}

// ---------- Project notes ----------

export async function listProjectNotes(projectId: string): Promise<ProjectNote[]> {
  const notes = await listByProject<ProjectNote>('projectNotes', projectId)
  return notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function createProjectNote(input: {
  projectId: string
  content: string
}): Promise<ProjectNote> {
  const now = new Date().toISOString()
  const note: ProjectNote = {
    id: generateId('note'),
    projectId: input.projectId,
    content: input.content.trim(),
    createdAt: now,
    updatedAt: now,
  }
  await putOne<ProjectNote>('projectNotes', note)
  const project = await getOne<Project>('projects', input.projectId)
  await addActivity({
    type: 'note_added',
    message: `ملاحظة جديدة في «${project?.name ?? 'مشروع'}»`,
    projectId: input.projectId,
    clientId: project?.clientId,
  })
  return note
}

export async function updateProjectNote(
  id: string,
  content: string,
): Promise<void> {
  const existing = await getOne<ProjectNote>('projectNotes', id)
  if (!existing) throw new Error('Note not found')
  await putOne<ProjectNote>('projectNotes', {
    ...existing,
    content: content.trim(),
    updatedAt: new Date().toISOString(),
  })
}

export async function deleteProjectNote(id: string): Promise<void> {
  await deleteOne('projectNotes', id)
}

export { todayISODate }
