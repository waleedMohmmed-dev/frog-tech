export type ProjectStatus = 'in_progress' | 'completed' | 'on_hold' | 'cancelled'

export type PaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'instapay'
  | 'vodafone_cash'
  | 'card'
  | 'other'

export type PaymentStatus = 'confirmed' | 'pending' | 'cancelled'

export interface Client {
  id: string
  name: string
  companyName?: string
  email?: string
  phone?: string
  address?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface Project {
  id: string
  name: string
  clientId?: string
  clientName?: string
  websiteUrl?: string
  previewImageUrl?: string
  description?: string
  category?: string
  startDate?: string
  completionDate?: string
  status: ProjectStatus
  progress?: number
  price?: number
  currency?: string
  notes?: string
  imageId?: string
  createdAt: string
  updatedAt: string
}

export type TimelineEventType =
  | 'project_created'
  | 'work_started'
  | 'design_completed'
  | 'development_started'
  | 'development_completed'
  | 'client_feedback'
  | 'revision'
  | 'delivery'
  | 'project_completed'
  | 'status_changed'
  | 'milestone_completed'
  | 'general_update'

export interface TimelineEvent {
  id: string
  projectId: string
  title: string
  description?: string
  type: TimelineEventType
  eventDate: string
  createdAt: string
  updatedAt?: string
}

export type MilestoneStatus = 'pending' | 'completed'

export interface Milestone {
  id: string
  projectId: string
  title: string
  description?: string
  dueDate?: string
  completedAt?: string
  status: MilestoneStatus
  createdAt: string
  updatedAt: string
}

export interface ProjectNote {
  id: string
  projectId: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface Payment {
  id: string
  projectId: string
  clientId?: string
  amount: number
  currency: string
  method: PaymentMethod
  status: PaymentStatus
  date: string
  referenceNumber?: string
  note?: string
  source?: 'project_price'
  createdAt: string
  updatedAt?: string
}

export interface Activity {
  id: string
  type: string
  message: string
  projectId?: string
  clientId?: string
  createdAt: string
}

export interface StoredImage {
  id: string
  projectId?: string
  name: string
  mimeType: string
  size: number
  blob: Blob
  createdAt: string
}

export interface OwnerAuthRecord {
  email: string
  name?: string
  salt: string
  hash: string
  iterations: number
  createdAt: string
}

export interface AppSettings {
  currency?: string
  ownerName?: string
  [key: string]: unknown
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  confirmed: 'مؤكد',
  pending: 'قيد الانتظار',
  cancelled: 'ملغي',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقداً',
  bank_transfer: 'تحويل بنكي',
  instapay: 'إنستاباي',
  vodafone_cash: 'فودافون كاش',
  card: 'بطاقة',
  other: 'أخرى',
}

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  on_hold: 'معلّق',
  cancelled: 'ملغي',
}

export const SUPPORTED_CURRENCIES = ['EGP', 'USD', 'SAR', 'EUR', 'GBP'] as const

export const DEFAULT_CURRENCY = 'EGP'
