'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ExternalLink,
  Eye,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ProjectImage } from '@/components/projects/project-image'
import { useClients, useProjects, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import { deleteProject, projectClientName } from '@/lib/repo'
import { formatDate, formatMoney } from '@/lib/utils'
import { urlHost } from '@/lib/images'
import {
  PROJECT_STATUS_LABELS,
  type Project,
  type ProjectStatus,
} from '@/lib/types'

const STATUS_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

const FILTER_STATUSES: ProjectStatus[] = ['in_progress', 'completed', 'on_hold', 'cancelled']

function ProjectActions({ project }: { project: Project }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteProject(project.id)
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم حذف المشروع')
      setConfirmDelete(false)
    } catch (err) {
      toast.error('فشل حذف المشروع', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setDeleting(false)
    }
  }

  const btn =
    'inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'

  return (
    <>
      <div className="flex items-center gap-1">
        <Link href={`/projects/${project.id}`} className={btn} title="عرض التفاصيل">
          <Eye className="size-4" />
        </Link>
        <Link href={`/projects/${project.id}/edit`} className={btn} title="تعديل">
          <Pencil className="size-4" />
        </Link>
        {project.websiteUrl && (
          <a
            href={project.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btn}
            title="فتح الموقع"
          >
            <ExternalLink className="size-4" />
          </a>
        )}
        <button
          type="button"
          className={`${btn} hover:bg-red-50 hover:text-danger`}
          title="حذف"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="size-4" />
        </button>
      </div>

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
    </>
  )
}

export function ProjectsManager() {
  const { data: projects, isLoading } = useProjects()
  const { data: clients } = useClients()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')

  const clientList = clients ?? []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = [...(projects ?? [])]

    if (q) {
      list = list.filter((p) => {
        const client = projectClientName(p, clientList)
        return (
          p.name.toLowerCase().includes(q) ||
          client.toLowerCase().includes(q) ||
          (p.websiteUrl ?? '').toLowerCase().includes(q)
        )
      })
    }
    if (statusFilter !== 'all') list = list.filter((p) => p.status === statusFilter)
    return list
  }, [projects, clientList, search, statusFilter])

  const hasFilters = search.trim() !== '' || statusFilter !== 'all'

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل المشاريع…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو العميل أو الرابط…"
              className="ps-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">كل الحالات</option>
            {FILTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Results bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? `${filtered.length} من ${projects?.length ?? 0} مشروع`
            : `${projects?.length ?? 0} مشروع`}
        </p>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="size-4" />
            مسح الفلاتر
          </Button>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-12 text-center">
            <FolderKanban className="mb-4 size-12 text-muted-foreground/40" />
            {projects?.length === 0 ? (
              <>
                <p className="font-bold text-foreground">لا توجد مشاريع بعد</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  أضف أول مشروع لتبدأ ببناء سجلك.
                </p>
                <Link href="/projects/new" className="mt-4">
                  <Button size="sm">
                    <Plus className="size-4" />
                    إضافة مشروع
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <p className="font-bold text-foreground">لا توجد نتائج</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  جرّب تعديل البحث أو مسح الفلاتر.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>
                  مسح الفلاتر
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const client = projectClientName(p, clientList)
            return (
              <Card key={p.id} className="flex flex-col overflow-hidden">
                <Link href={`/projects/${p.id}`} className="block">
                  <ProjectImage
                    imageId={p.imageId}
                    previewImageUrl={p.previewImageUrl}
                    alt={p.name}
                    className="h-44 w-full"
                  />
                </Link>
                <CardContent className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/projects/${p.id}`}
                        className="block truncate text-sm font-extrabold text-foreground hover:text-primary"
                      >
                        {p.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {client !== '—' ? client : 'بدون عميل'}
                      </p>
                    </div>
                    <Badge variant={STATUS_BADGE[p.status]}>
                      {PROJECT_STATUS_LABELS[p.status]}
                    </Badge>
                  </div>

                  {p.websiteUrl && (
                    <a
                      href={p.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 truncate text-xs text-primary hover:underline"
                      dir="ltr"
                    >
                      <ExternalLink className="size-3 shrink-0" />
                      <span className="truncate">{urlHost(p.websiteUrl)}</span>
                    </a>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                    <span className="text-xs text-muted-foreground">
                      {p.price != null
                        ? formatMoney(p.price, p.currency ?? 'EGP')
                        : formatDate(p.createdAt)}
                    </span>
                    <ProjectActions project={p} />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
