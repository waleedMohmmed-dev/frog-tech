'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Flag,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useMilestones, revalidateAll } from '@/hooks/use-data'
import {
  createMilestone,
  deleteMilestone,
  updateMilestone,
} from '@/lib/repo'
import { formatDate } from '@/lib/utils'
import type { Milestone } from '@/lib/types'
import { cn } from '@/lib/utils'

interface MilestoneFormState {
  title: string
  description: string
  dueDate: string
}

const EMPTY_FORM: MilestoneFormState = { title: '', description: '', dueDate: '' }

function isOverdue(m: Milestone): boolean {
  return (
    m.status === 'pending' &&
    !!m.dueDate &&
    m.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)
  )
}

export function MilestonesTab({ projectId }: { projectId: string }) {
  const { data: milestones, isLoading } = useMilestones(projectId)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Milestone | null>(null)
  const [form, setForm] = useState<MilestoneFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Milestone | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)

  const list = milestones ?? []
  const completedCount = list.filter((m) => m.status === 'completed').length

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(m: Milestone) {
    setEditing(m)
    setForm({
      title: m.title,
      description: m.description ?? '',
      dueDate: m.dueDate?.slice(0, 10) ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || saving) return
    setSaving(true)
    try {
      if (editing) {
        await updateMilestone(editing.id, {
          title: form.title,
          description: form.description,
          dueDate: form.dueDate || undefined,
        })
        toast.success('تم تحديث المعلم')
      } else {
        await createMilestone({
          projectId,
          title: form.title,
          description: form.description,
          dueDate: form.dueDate || undefined,
        })
        toast.success('تمت إضافة المعلم')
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

  async function toggleStatus(m: Milestone) {
    setToggling(m.id)
    try {
      await updateMilestone(m.id, {
        status: m.status === 'completed' ? 'pending' : 'completed',
      })
      await revalidateAll()
    } catch {
      toast.error('فشل تحديث المعلم')
    } finally {
      setToggling(null)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteMilestone(deleteTarget.id)
      await revalidateAll()
      toast.success('تم حذف المعلم')
      setDeleteTarget(null)
    } catch {
      toast.error('فشل حذف المعلم')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {list.length > 0
            ? `${completedCount} من ${list.length} معلم مكتمل`
            : 'لا توجد معالم بعد'}
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4" />
          إضافة معلم
        </Button>
      </div>

      {list.length > 0 && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${list.length ? (completedCount / list.length) * 100 : 0}%` }}
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
        </div>
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <Flag className="mb-3 size-10 text-muted-foreground/40" />
            <p className="font-bold text-foreground">لا توجد معالم</p>
            <p className="mt-1 text-sm text-muted-foreground">
              قسّم المشروع إلى معالم قابلة للتتبع مع تواريخ استحقاق.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((m) => {
            const overdue = isOverdue(m)
            const done = m.status === 'completed'
            return (
              <Card
                key={m.id}
                className={cn(overdue && 'border-danger/40')}
              >
                <CardContent className="flex items-start gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => toggleStatus(m)}
                    disabled={toggling === m.id}
                    title={done ? 'إعادة فتح' : 'وضع كمكتمل'}
                    className={cn(
                      'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                      done
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border hover:border-primary',
                    )}
                  >
                    {toggling === m.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : done ? (
                      <CheckCircle2 className="size-4" />
                    ) : null}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          'text-sm font-extrabold',
                          done ? 'text-muted-foreground line-through' : 'text-foreground',
                        )}
                      >
                        {m.title}
                      </p>
                      {overdue && <Badge variant="danger">متأخر</Badge>}
                      {done && <Badge variant="success">مكتمل</Badge>}
                    </div>
                    {m.description && (
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                        {m.description}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {m.dueDate ? `الاستحقاق: ${formatDate(m.dueDate)}` : 'بدون تاريخ استحقاق'}
                      {m.completedAt && ` · أُنجز ${formatDate(m.completedAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!done && (
                      <button
                        type="button"
                        onClick={() => toggleStatus(m)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                        title="وضع كمكتمل"
                      >
                        <CheckCircle2 className="size-4" />
                      </button>
                    )}
                    {done && (
                      <button
                        type="button"
                        onClick={() => toggleStatus(m)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                        title="إعادة فتح"
                      >
                        <RotateCcw className="size-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="تعديل"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-danger"
                      title="حذف"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add/Edit dialog */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg">
            <CardContent className="space-y-4 p-6">
              <h3 className="text-lg font-extrabold text-foreground">
                {editing ? 'تعديل معلم' : 'إضافة معلم'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-title">عنوان المعلم *</Label>
                  <Input
                    id="ms-title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="مثال: تصميم الواجهة الرئيسية"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-desc">وصف</Label>
                  <Textarea
                    id="ms-desc"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="تفاصيل المعلم…"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-due">تاريخ الاستحقاق</Label>
                  <Input
                    id="ms-due"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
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
        title="حذف المعلم"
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
