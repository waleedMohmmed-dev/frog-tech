'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Activity,
  ArrowRight,
  Calendar,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  Loader2,
  Pencil,
  StickyNote,
  Trash2,
  User,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Select } from '@/components/ui/select'
import { ProjectImage } from '@/components/projects/project-image'
import { OverviewTab } from '@/components/projects/workspace/overview-tab'
import { TimelineTab } from '@/components/projects/workspace/timeline-tab'
import { MilestonesTab } from '@/components/projects/workspace/milestones-tab'
import { NotesTab } from '@/components/projects/workspace/notes-tab'
import { ActivityTab } from '@/components/projects/workspace/activity-tab'
import { FinanceTab } from '@/components/projects/workspace/finance-tab'
import { useClients, useProject, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import {
  ProjectHasPaymentsError,
  deleteProject,
  projectClientName,
  updateProject,
  updateProjectProgress,
} from '@/lib/repo'
import { formatDate, formatDateTime } from '@/lib/utils'
import { urlHost } from '@/lib/images'
import {
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const STATUS_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

const TABS = [
  { id: 'overview', label: 'نظرة عامة', icon: FileText },
  { id: 'timeline', label: 'الجدول الزمني', icon: Calendar },
  { id: 'milestones', label: 'المعالم', icon: Flag },
  { id: 'finance', label: 'المالية', icon: Wallet },
  { id: 'notes', label: 'الملاحظات', icon: StickyNote },
  { id: 'activity', label: 'سجل النشاط', icon: Activity },
] as const

type TabId = (typeof TABS)[number]['id']

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function ProjectWorkspace({ id }: { id: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: project, isLoading } = useProject(id)
  const { data: clients } = useClients()
  const initialTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? (searchParams.get('tab') as TabId)
    : 'overview'
  const [tab, setTab] = useState<TabId>(initialTab)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [statusSaving, setStatusSaving] = useState(false)
  const [progressDraft, setProgressDraft] = useState<number | null>(null)
  const [progressSaving, setProgressSaving] = useState(false)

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

  const record = project
  const clientName = projectClientName(record, clients ?? [])
  const progress = progressDraft ?? record.progress ?? 0

  async function handleStatusChange(status: ProjectStatus) {
    if (status === record.status) return
    setStatusSaving(true)
    try {
      await updateProject(record.id, { status })
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم تحديث حالة المشروع')
    } catch {
      toast.error('فشل تحديث الحالة')
    } finally {
      setStatusSaving(false)
    }
  }

  async function commitProgress(value: number) {
    setProgressSaving(true)
    try {
      await updateProjectProgress(record.id, value)
      setProgressDraft(null)
      await revalidateProjects()
      await revalidateAll()
    } catch {
      toast.error('فشل حفظ التقدم')
    } finally {
      setProgressSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteProject(record.id)
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم حذف المشروع')
      router.push('/projects')
      router.refresh()
    } catch (err) {
      toast.error('فشل حذف المشروع', {
        description:
          err instanceof ProjectHasPaymentsError
            ? `لا يمكن حذف المشروع — لديه ${err.paymentCount} دفعة مسجلة. احذفها أولاً من تبويب «المالية».`
            : err instanceof Error
              ? err.message
              : undefined,
      })
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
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

      {/* Header card */}
      <Card className="overflow-hidden">
        <ProjectImage
          imageId={project.imageId}
          previewImageUrl={project.previewImageUrl}
          alt={project.name}
          className="h-48 w-full sm:h-60"
        />
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold text-foreground">{project.name}</h1>
              <p className="mt-1 font-mono text-xs text-muted-foreground" dir="ltr">
                {project.id}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_BADGE[project.status]}>
                  {PROJECT_STATUS_LABELS[project.status]}
                </Badge>
                {project.category && <Badge variant="outline">{project.category}</Badge>}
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
                  {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((s) => (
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

          {/* Progress */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-extrabold text-foreground">نسبة الإنجاز</span>
              <span className="text-sm font-extrabold text-primary" dir="ltr">
                {progress}%
                {progressSaving && <Loader2 className="ms-1 inline size-3.5 animate-spin" />}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgressDraft(Number(e.target.value))}
              onPointerUp={() => progressDraft !== null && commitProgress(progressDraft)}
              onKeyUp={() => progressDraft !== null && commitProgress(progressDraft)}
              onBlur={() => progressDraft !== null && commitProgress(progressDraft)}
              className="mt-3 w-full accent-primary"
              aria-label="نسبة إنجاز المشروع"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              التقدم يدوي ومستقل عن حالة المشروع — الوصول إلى 100% لا يغيّر الحالة تلقائياً.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map(({ id: tabId, label, icon: Icon }) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setTab(tabId)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-bold transition-colors',
                tab === tabId
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab project={project} />}
      {tab === 'timeline' && <TimelineTab projectId={project.id} />}
      {tab === 'milestones' && <MilestonesTab projectId={project.id} />}
      {tab === 'finance' && <FinanceTab project={project} />}
      {tab === 'notes' && <NotesTab projectId={project.id} />}
      {tab === 'activity' && <ActivityTab projectId={project.id} />}

      <ConfirmDialog
        open={confirmDelete}
        title="حذف المشروع"
        description={`هل أنت متأكد من حذف «${project.name}»؟ سيؤدي ذلك أيضاً إلى حذف صوره وأحداثه ومعالمه وملاحظاته. إذا وُجدت مدفوعات مسجلة يجب حذفها أولاً من تبويب «المالية». لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف المشروع"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
