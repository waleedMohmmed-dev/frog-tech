'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  Loader2,
  MapPin,
  PauseCircle,
  Pencil,
  StickyNote,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ProjectImage } from '@/components/projects/project-image'
import {
  usePayments,
  useProjects,
  revalidateAll,
  revalidateProjects,
} from '@/hooks/use-data'
import {
  ClientHasProjectsError,
  computeClientStats,
  deleteClient,
  findUnlinkedNameMatches,
  linkProjectsByExactName,
} from '@/lib/repo'
import { formatDate, formatDateTime, formatMoney } from '@/lib/utils'
import { computeClientFinance, computeProjectFinance } from '@/lib/finance'
import { PROJECT_PAYMENT_STATE_LABELS } from '@/lib/types'
import { urlHost } from '@/lib/images'
import { PROJECT_STATUS_LABELS, type Project, type ProjectStatus } from '@/lib/types'
import useSWR from 'swr'
import { getOne } from '@/lib/db'
import type { Client } from '@/lib/types'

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

function ProjectRow({ project, paidLabel }: { project: Project; paidLabel?: string }) {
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
          {project.category ?? '—'}
          {project.websiteUrl ? ` · ${urlHost(project.websiteUrl)}` : ''}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          البدء: {formatDate(project.startDate)} · الإنجاز: {formatDate(project.completionDate)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge variant={STATUS_BADGE[project.status]}>
          {PROJECT_STATUS_LABELS[project.status]}
        </Badge>
        {paidLabel && <span className="text-[11px] font-bold text-muted-foreground">{paidLabel}</span>}
      </div>
      <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function ClientDetails({ id }: { id: string }) {
  const router = useRouter()
  const { data: client, isLoading } = useSWR<Client | null>(
    `client:${id}`,
    async () => (await getOne<Client>('clients', id)) ?? null,
  )
  const { data: projects } = useProjects()
  const { data: payments } = usePayments()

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
  const stats = computeClientStats(clientProjects)
  const financeSummary = computeClientFinance(clientProjects, payments ?? [])
  const unlinkedMatches = findUnlinkedNameMatches(clientRecord, projects ?? [])

  const financeRows = clientProjects.map((p) => ({
    project: p,
    finance: computeProjectFinance(p, payments ?? []),
  }))
  const hasAnyFinance = financeRows.some(
    ({ project: p, finance: f }) => p.price != null || f.paidMinor > 0,
  )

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
        // Shouldn't happen (dialog handles choice), but stay safe.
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

  const statCards = [
    { label: 'إجمالي المشاريع', value: stats.total, icon: FolderKanban },
    { label: 'مكتملة', value: stats.completed, icon: CheckCircle2 },
    { label: 'قيد التنفيذ', value: stats.inProgress, icon: Clock },
    { label: 'معلّقة', value: stats.onHold, icon: PauseCircle },
    { label: 'ملغاة', value: stats.cancelled, icon: XCircle },
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          كل العملاء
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
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="البريد الإلكتروني">
                {client.email ? (
                  <a href={`mailto:${client.email}`} className="text-primary hover:underline" dir="ltr">
                    {client.email}
                  </a>
                ) : (
                  '—'
                )}
              </Field>
              <Field label="الهاتف">
                {client.phone ? (
                  <a href={`tel:${client.phone}`} className="text-primary hover:underline" dir="ltr">
                    {client.phone}
                  </a>
                ) : (
                  '—'
                )}
              </Field>
              <Field label="العنوان">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  {client.address || '—'}
                </span>
              </Field>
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

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {statCards.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="flex flex-col items-center gap-1 p-4 text-center">
              <Icon className="size-5 text-primary" />
              <p className="text-xl font-extrabold text-foreground">{value}</p>
              <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Financial overview */}
      {hasAnyFinance && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" />
              النظرة المالية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[...financeSummary.totalValue.entries()].map(([cur, minor]) => (
                <div key={`v-${cur}`} className="rounded-lg bg-surface p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">إجمالي قيمة المشاريع ({cur})</p>
                  <p className="mt-1 text-sm font-extrabold text-foreground" dir="ltr">
                    {formatMoney(minor / 100, cur)}
                  </p>
                </div>
              ))}
              {[...financeSummary.totalReceived.entries()].map(([cur, minor]) => (
                <div key={`r-${cur}`} className="rounded-lg bg-surface p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">المبلغ المستلم ({cur})</p>
                  <p className="mt-1 text-sm font-extrabold text-primary" dir="ltr">
                    {formatMoney(minor / 100, cur)}
                  </p>
                </div>
              ))}
              {[...financeSummary.totalOutstanding.entries()].map(([cur, minor]) => (
                <div key={`o-${cur}`} className="rounded-lg bg-surface p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">الرصيد المستحق ({cur})</p>
                  <p className="mt-1 text-sm font-extrabold text-foreground" dir="ltr">
                    {formatMoney(minor / 100, cur)}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              مشاريع مدفوعة بالكامل: {financeSummary.paidProjects} · مدفوعة جزئياً:{' '}
              {financeSummary.partialProjects} · غير مدفوعة: {financeSummary.unpaidProjects}
            </p>
          </CardContent>
        </Card>
      )}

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
            مشاريع العميل
          </CardTitle>
          <Link href={`/projects/new`}>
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
              {financeRows.map(({ project: p, finance: f }) => (
                <ProjectRow
                  key={p.id}
                  project={p}
                  paidLabel={
                    p.price != null || f.paidMinor > 0
                      ? `${formatMoney(f.paid, f.currency)} / ${p.price != null ? formatMoney(p.price, f.currency) : '—'} · ${PROJECT_PAYMENT_STATE_LABELS[f.state]}`
                      : undefined
                  }
                />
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
