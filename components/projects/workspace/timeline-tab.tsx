'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  Calendar,
  CheckCircle2,
  Flag,
  History,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  useTimelineEvents,
  revalidateAll,
} from '@/hooks/use-data'
import {
  createTimelineEvent,
  deleteTimelineEvent,
  updateTimelineEvent,
} from '@/lib/repo'
import { formatDate, formatDateTime, todayISODate } from '@/lib/utils'
import {
  TIMELINE_EVENT_LABELS,
  type TimelineEvent,
  type TimelineEventType,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const EVENT_ICONS: Record<TimelineEventType, typeof Flag> = {
  project_created: Flag,
  work_started: Flag,
  design_completed: Flag,
  development_started: Flag,
  development_completed: CheckCircle2,
  client_feedback: History,
  revision: History,
  delivery: CheckCircle2,
  project_completed: CheckCircle2,
  status_changed: History,
  milestone_completed: CheckCircle2,
  general_update: History,
}

const MILESTONE_TYPES = new Set<TimelineEventType>([
  'project_created',
  'development_completed',
  'delivery',
  'project_completed',
  'milestone_completed',
])

interface EventFormState {
  title: string
  type: TimelineEventType
  eventDate: string
  description: string
}

const EMPTY_FORM: EventFormState = {
  title: '',
  type: 'general_update',
  eventDate: todayISODate(),
  description: '',
}

export function TimelineTab({ projectId }: { projectId: string }) {
  const { data: events, isLoading } = useTimelineEvents(projectId)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<TimelineEvent | null>(null)
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<TimelineEvent | null>(null)
  const [deleting, setDeleting] = useState(false)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(ev: TimelineEvent) {
    setEditing(ev)
    setForm({
      title: ev.title,
      type: ev.type,
      eventDate: ev.eventDate.slice(0, 10),
      description: ev.description ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || saving) return
    setSaving(true)
    try {
      const payload = {
        title: form.title,
        type: form.type,
        eventDate: form.eventDate ? new Date(form.eventDate).toISOString() : undefined,
        description: form.description,
      }
      if (editing) {
        await updateTimelineEvent(editing.id, payload)
        toast.success('تم تحديث الحدث')
      } else {
        await createTimelineEvent({ projectId, ...payload })
        toast.success('تمت إضافة الحدث')
      }
      setDialogOpen(false)
      await revalidateAll()
    } catch (err) {
      toast.error('فشل الحفظ', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTimelineEvent(deleteTarget.id)
      await revalidateAll()
      toast.success('تم حذف الحدث')
      setDeleteTarget(null)
    } catch {
      toast.error('فشل حذف الحدث')
    } finally {
      setDeleting(false)
    }
  }

  const sorted = [...(events ?? [])].sort((a, b) =>
    a.eventDate.localeCompare(b.eventDate),
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {sorted.length} حدث مسجّل في الجدول الزمني
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4" />
          إضافة حدث
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
        </div>
      ) : sorted.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <Calendar className="mb-3 size-10 text-muted-foreground/40" />
            <p className="font-bold text-foreground">لا توجد أحداث بعد</p>
            <p className="mt-1 text-sm text-muted-foreground">
              أضف أحداث المشروع المهمة: بدء العمل، التسليم، ملاحظات العميل…
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6">
            <ol className="relative space-y-6 border-s-2 border-border ps-6">
              {sorted.map((ev) => {
                const Icon = EVENT_ICONS[ev.type] ?? History
                const milestone = MILESTONE_TYPES.has(ev.type)
                return (
                  <li key={ev.id} className="relative">
                    <span
                      className={cn(
                        'absolute -start-[31px] top-0 flex size-5 items-center justify-center rounded-full border-2 border-background',
                        milestone ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      <Icon className="size-3" />
                    </span>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-foreground">{ev.title}</p>
                          {milestone && <Badge variant="primary">معلم</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {TIMELINE_EVENT_LABELS[ev.type]} · {formatDate(ev.eventDate)}
                          {ev.updatedAt && ' · مُعدّل'}
                        </p>
                        {ev.description && (
                          <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">
                            {ev.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="تعديل"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-danger"
                          title="حذف"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg">
            <CardContent className="space-y-4 p-6">
              <h3 className="text-lg font-extrabold text-foreground">
                {editing ? 'تعديل حدث' : 'إضافة حدث للجدول الزمني'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ev-title">عنوان الحدث *</Label>
                  <Input
                    id="ev-title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="مثال: تسليم النسخة الأولى"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ev-type">نوع الحدث</Label>
                    <Select
                      id="ev-type"
                      value={form.type}
                      onChange={(e) =>
                        setForm({ ...form, type: e.target.value as TimelineEventType })
                      }
                    >
                      {(Object.keys(TIMELINE_EVENT_LABELS) as TimelineEventType[]).map((t) => (
                        <option key={t} value={t}>
                          {TIMELINE_EVENT_LABELS[t]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ev-date">تاريخ الحدث</Label>
                    <Input
                      id="ev-date"
                      type="date"
                      value={form.eventDate}
                      onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-desc">وصف</Label>
                  <Textarea
                    id="ev-desc"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="تفاصيل إضافية…"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
                    إلغاء
                  </Button>
                  <Button type="submit" disabled={!form.title.trim() || saving}>
                    {saving && <Loader2 className="size-4 animate-spin" />}
                    {editing ? 'حفظ' : 'إضافة'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف الحدث"
        description={`هل أنت متأكد من حذف «${deleteTarget?.title}»؟`}
        confirmLabel="حذف"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
