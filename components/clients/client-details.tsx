'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowRight,
  Building2,
  ExternalLink,
  FolderKanban,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  StickyNote,
  Trash2,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ProjectImage } from '@/components/projects/project-image'
import {
  useClient,
  useProjects,
  revalidateAll,
  revalidateProjects,
} from '@/hooks/use-data'
import {
  ClientHasProjectsError,
  deleteClient,
  findUnlinkedNameMatches,
  linkProjectsByExactName,
} from '@/lib/repo'
import { formatDate, formatDateTime, whatsappLink } from '@/lib/utils'
import { urlHost } from '@/lib/images'
import { PROJECT_STATUS_LABELS, type Project, type ProjectStatus } from '@/lib/types'

const STATUS_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{children}</dd>
    </div>
  )
}

function ProjectRow({ project }: { project: Project }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex items-center gap-4 rounded-lg border border-border p-3 transition-colors hover:bg-surface"
    >
      <ProjectImage
        imageId={project.imageId}
        previewImageUrl={project.previewImageUrl}
        alt={project.name}
        className="size-14 shrink-0 rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold text-foreground">{project.name}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {project.websiteUrl ? urlHost(project.websiteUrl) : '—'}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          البدء: {formatDate(project.startDate)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge variant={STATUS_BADGE[project.status]}>
          {PROJECT_STATUS_LABELS[project.status]}
        </Badge>
      </div>
      <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function ClientDetails({ id }: { id: string }) {
  const router = useRouter()
  const { data: client, isLoading } = useClient(id)
  const { data: projects } = useProjects()

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [linking, setLinking] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل العميل…
      </div>
    )
  }
  if (!client) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-12 text-center">
          <p className="font-bold text-foreground">العميل غير موجود</p>
          <Link href="/clients">
            <Button variant="outline" size="sm">
              <ArrowRight className="size-4" />
              العودة إلى العملاء
            </Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  const clientRecord = client
  const clientProjects = (projects ?? []).filter((p) => p.clientId === clientRecord.id)
  const unlinkedMatches = findUnlinkedNameMatches(clientRecord, projects ?? [])

  async function handleLinkMatches() {
    setLinking(true)
    try {
      const n = await linkProjectsByExactName(clientRecord)
      await revalidateProjects()
      await revalidateAll()
      toast.success(n > 0 ? `تم ربط ${n} مشروع بالعميل` : 'لا توجد مشاريع مطابقة')
    } catch {
      toast.error('فشل ربط المشاريع')
    } finally {
      setLinking(false)
    }
  }

  async function handleDelete(removeAssociations: boolean) {
    setDeleting(true)
    try {
      await deleteClient(clientRecord.id, { removeAssociations })
      await revalidateAll()
      await revalidateProjects()
      toast.success('تم حذف العميل')
      router.push('/clients')
      router.refresh()
    } catch (err) {
      if (err instanceof ClientHasProjectsError) {
        toast.error('العميل مرتبط بمشاريع — اختر فك الارتباط أولاً')
      } else {
        toast.error('فشل حذف العميل', {
          description: err instanceof Error ? err.message : undefined,
        })
      }
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          عملاء في الانتظار
        </Link>
        <div className="flex items-center gap-2">
          <Link href={`/clients/${client.id}/edit`}>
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

      {/* Info card */}
      <Card>
        <CardContent className="flex items-start gap-4 p-6">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Users className="size-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-extrabold text-foreground">{client.name}</h1>
            {client.companyName && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Building2 className="size-4" />
                {client.companyName}
              </p>
            )}
            {(() => {
              const wa = whatsappLink(client.phone)
              return client.phone ? (
                <div className="mt-3">
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm font-bold text-green-700 transition-colors hover:bg-green-100"
                      dir="ltr"
                    >
                      <MessageCircle className="size-4 shrink-0" />
                      {client.phone}
                    </a>
                  ) : (
                    <p className="flex items-center gap-1.5 text-sm text-foreground" dir="ltr">
                      <Phone className="size-4 text-muted-foreground" />
                      {client.phone}
                    </p>
                  )}
                </div>
              ) : null
            })()}
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {client.email && (
                <Field label="البريد الإلكتروني">
                  <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 text-primary hover:underline" dir="ltr">
                    <Mail className="size-3.5" />
                    {client.email}
                  </a>
                </Field>
              )}
              <Field label="تاريخ الإضافة">{formatDate(client.createdAt)}</Field>
              <Field label="آخر تحديث">{formatDateTime(client.updatedAt)}</Field>
            </dl>
            {client.notes && (
              <div className="mt-4 rounded-lg bg-surface p-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <StickyNote className="size-3.5" />
                  ملاحظات
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{client.notes}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Name-match linking */}
      {unlinkedMatches.length > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-foreground">
              يوجد <span className="font-bold">{unlinkedMatches.length}</span> مشروع باسم
              «{client.name}» غير مرتبط بهذا العميل.
            </p>
            <Button size="sm" variant="outline" onClick={handleLinkMatches} disabled={linking}>
              {linking && <Loader2 className="size-4 animate-spin" />}
              ربط المشاريع المطابقة
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Projects */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="size-4 text-primary" />
            مشاريع العميل ({clientProjects.length})
          </CardTitle>
          <Link href="/projects/new">
            <Button variant="ghost" size="sm">
              + مشروع جديد
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {clientProjects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <FolderKanban className="mx-auto mb-3 size-10 text-muted-foreground/50" />
              <p className="text-sm font-bold text-foreground">لا توجد مشاريع مرتبطة</p>
              <p className="mt-1 text-xs text-muted-foreground">
                اربط مشاريع بهذا العميل من صفحة المشروع.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {clientProjects.map((p) => (
                <ProjectRow key={p.id} project={p} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete — safe dialog */}
      {clientProjects.length === 0 ? (
        <ConfirmDialog
          open={confirmDelete}
          title="حذف العميل"
          description={`هل أنت متأكد من حذف «${client.name}»؟ لا يمكن التراجع عن هذا الإجراء.`}
          confirmLabel="حذف"
          danger
          busy={deleting}
          onConfirm={() => handleDelete(false)}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : (
        confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <Card className="w-full max-w-md">
              <CardContent className="space-y-4 p-6">
                <div>
                  <h3 className="text-lg font-extrabold text-foreground">حذف العميل</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    العميل «{client.name}» مرتبط بـ{' '}
                    <span className="font-bold text-foreground">{clientProjects.length} مشروع</span>.
                    لن تُحذف المشاريع — يمكنك إلغاء العملية أو فك الارتباط مع
                    الاحتفاظ بجميع بيانات المشاريع.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                    إلغاء
                  </Button>
                  <Button variant="danger" disabled={deleting} onClick={() => handleDelete(true)}>
                    {deleting && <Loader2 className="size-4 animate-spin" />}
                    فك الارتباط وحذف العميل
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )
      )}
    </div>
  )
}
