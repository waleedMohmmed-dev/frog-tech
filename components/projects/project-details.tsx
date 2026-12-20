'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Trash2,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Select } from '@/components/ui/select'
import { ProjectImage } from '@/components/projects/project-image'
import { useClients, useProject, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import { deleteProject, projectClientName, updateProject } from '@/lib/repo'
import { formatDate, formatMoney } from '@/lib/utils'
import { urlHost } from '@/lib/images'
import {
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@/lib/types'

const STATUS_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

const EDITABLE_STATUSES: ProjectStatus[] = ['in_progress', 'completed', 'on_hold']

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function ProjectDetails({ id }: { id: string }) {
  const router = useRouter()
  const { data: project, isLoading } = useProject(id)
  const { data: clients } = useClients()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [statusSaving, setStatusSaving] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل المشروع…
      </div>
    )
  }

  if (!project) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-12 text-center">
          <p className="font-bold text-foreground">المشروع غير موجود</p>
          <p className="text-sm text-muted-foreground">
            ربما تم حذفه أو أن الرابط غير صحيح.
          </p>
          <Link href="/projects">
            <Button variant="outline" size="sm">
              <ArrowRight className="size-4" />
              العودة إلى المشاريع
            </Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  const clientName = projectClientName(project, clients ?? [])
  const statusOptions = EDITABLE_STATUSES.includes(project.status)
    ? EDITABLE_STATUSES
    : [...EDITABLE_STATUSES, project.status]

  async function handleStatusChange(status: ProjectStatus) {
    if (status === project!.status) return
    setStatusSaving(true)
    try {
      await updateProject(project!.id, { status })
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم تحديث حالة المشروع')
    } catch {
      toast.error('فشل تحديث الحالة')
    } finally {
      setStatusSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteProject(project!.id)
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم حذف المشروع')
      router.push('/projects')
      router.refresh()
    } catch (err) {
      toast.error('فشل حذف المشروع', {
        description: err instanceof Error ? err.message : undefined,
      })
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          كل المشاريع
        </Link>
        <div className="flex items-center gap-2">
          <Link href={`/projects/${project.id}/edit`}>
            <Button variant="outline" size="sm">
              <Pencil className="size-4" />
              تعديل
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            className="text-danger hover:bg-red-50"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" />
            حذف
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <ProjectImage
          imageId={project.imageId}
          previewImageUrl={project.previewImageUrl}
          alt={project.name}
          className="h-48 w-full sm:h-60"
        />
        <CardContent className="space-y-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold text-foreground">{project.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_BADGE[project.status]}>
                  {PROJECT_STATUS_LABELS[project.status]}
                </Badge>
                {project.clientId ? (
                  <Link
                    href={`/clients/${project.clientId}`}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary hover:bg-primary/20"
                  >
                    <User className="size-3" />
                    {clientName !== '—' ? clientName : 'عميل'}
                  </Link>
                ) : clientName !== '—' ? (
                  <Badge variant="outline">{clientName}</Badge>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-muted-foreground">الحالة:</label>
                <Select
                  value={project.status}
                  onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                  className="h-9 w-36 text-xs"
                  disabled={statusSaving}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {PROJECT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
                {statusSaving && <Loader2 className="size-4 animate-spin text-primary" />}
              </div>
              {project.websiteUrl && (
                <a href={project.websiteUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm">
                    <ExternalLink className="size-4" />
                    فتح الموقع
                  </Button>
                </a>
              )}
            </div>
          </div>

          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="العميل">
              {project.clientId ? (
                <Link
                  href={`/clients/${project.clientId}`}
                  className="inline-flex items-center gap-1.5 text-primary hover:underline"
                >
                  <User className="size-3.5" />
                  {clientName !== '—' ? clientName : 'عميل'}
                </Link>
              ) : (
                clientName !== '—' ? clientName : 'بدون عميل'
              )}
            </Field>
            <Field label="رابط الموقع">
              {project.websiteUrl ? (
                <a
                  href={project.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary hover:underline"
                  dir="ltr"
                >
                  <Globe className="size-3.5" />
                  {urlHost(project.websiteUrl)}
                </a>
              ) : (
                '—'
              )}
            </Field>
            <Field label="السعر">
              {project.price != null
                ? formatMoney(project.price, project.currency ?? 'EGP')
                : '—'}
            </Field>
            <Field label="تاريخ البدء">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground" />
                {formatDate(project.startDate)}
              </span>
            </Field>
            <Field label="أُضيف في">{formatDate(project.createdAt)}</Field>
            <Field label="آخر تحديث">{formatDate(project.updatedAt)}</Field>
          </dl>

          {project.description && (
            <div>
              <h3 className="mb-2 text-sm font-extrabold text-foreground">الوصف</h3>
              <p className="whitespace-pre-wrap rounded-lg bg-surface p-4 text-sm leading-relaxed text-foreground">
                {project.description}
              </p>
            </div>
          )}

          {project.notes && (
            <div>
              <h3 className="mb-2 text-sm font-extrabold text-foreground">ملاحظات</h3>
              <p className="whitespace-pre-wrap rounded-lg bg-surface p-4 text-sm leading-relaxed text-foreground">
                {project.notes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="حذف المشروع"
        description={`هل أنت متأكد من حذف «${project.name}»؟ سيؤدي ذلك أيضاً إلى حذف صوره وأي بيانات مرتبطة به. لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف المشروع"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
