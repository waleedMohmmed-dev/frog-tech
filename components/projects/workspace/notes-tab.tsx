'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Pencil, Plus, StickyNote, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Textarea } from '@/components/ui/textarea'
import { useProjectNotes, revalidateAll } from '@/hooks/use-data'
import {
  createProjectNote,
  deleteProjectNote,
  updateProjectNote,
} from '@/lib/repo'
import { formatDateTime } from '@/lib/utils'
import type { ProjectNote } from '@/lib/types'

export function NotesTab({ projectId }: { projectId: string }) {
  const { data: notes, isLoading } = useProjectNotes(projectId)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<ProjectNote | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ProjectNote | null>(null)
  const [deleting, setDeleting] = useState(false)

  const list = notes ?? []

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim() || saving) return
    setSaving(true)
    try {
      await createProjectNote({ projectId, content: draft })
      setDraft('')
      await revalidateAll()
      toast.success('تمت إضافة الملاحظة')
    } catch {
      toast.error('فشل إضافة الملاحظة')
    } finally {
      setSaving(false)
    }
  }

  async function handleEditSave() {
    if (!editing || !editDraft.trim() || saving) return
    setSaving(true)
    try {
      await updateProjectNote(editing.id, editDraft)
      setEditing(null)
      await revalidateAll()
      toast.success('تم تحديث الملاحظة')
    } catch {
      toast.error('فشل تحديث الملاحظة')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteProjectNote(deleteTarget.id)
      await revalidateAll()
      toast.success('تم حذف الملاحظة')
      setDeleteTarget(null)
    } catch {
      toast.error('فشل حذف الملاحظة')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleAdd} className="space-y-3">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="اكتب ملاحظة جديدة عن هذا المشروع…"
              className="min-h-20"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={!draft.trim() || saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                إضافة ملاحظة
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
        </div>
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <StickyNote className="mb-3 size-10 text-muted-foreground/40" />
            <p className="font-bold text-foreground">لا توجد ملاحظات</p>
            <p className="mt-1 text-sm text-muted-foreground">
              سجّل ملاحظات داخلية، تفاصيل نقاش، أو تحديثات سريعة.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((n) => (
            <Card key={n.id}>
              <CardContent className="p-4">
                {editing?.id === n.id ? (
                  <div className="space-y-3">
                    <Textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="min-h-20"
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                        إلغاء
                      </Button>
                      <Button size="sm" onClick={handleEditSave} disabled={!editDraft.trim() || saving}>
                        {saving && <Loader2 className="size-4 animate-spin" />}
                        حفظ
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {n.content}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(n.createdAt)}
                        {n.updatedAt !== n.createdAt && ' · مُعدّلة'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(n)
                            setEditDraft(n.content)
                          }}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="تعديل"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(n)}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-danger"
                          title="حذف"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف الملاحظة"
        description="هل أنت متأكد من حذف هذه الملاحظة؟"
        confirmLabel="حذف"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
