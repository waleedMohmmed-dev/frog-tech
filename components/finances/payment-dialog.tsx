'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createPayment, updatePayment, type PaymentInput } from '@/lib/repo'
import { revalidateAll } from '@/hooks/use-data'
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
  type Payment,
  type PaymentMethod,
  type PaymentStatus,
  type Project,
} from '@/lib/types'

interface PaymentDialogProps {
  open: boolean
  onClose: () => void
  /** Project this payment belongs to (required for new payments). */
  project?: Project
  /** When set, the dialog edits this payment instead of creating one. */
  editing?: Payment | null
  /** Optional preselected project for the finances page. */
  defaultProjectId?: string
  projects?: Project[]
}

export function PaymentDialog({
  open,
  onClose,
  project,
  editing,
  defaultProjectId,
  projects,
}: PaymentDialogProps) {
  const [projectId, setProjectId] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('EGP')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [status, setStatus] = useState<PaymentStatus>('confirmed')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [referenceNumber, setReferenceNumber] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setProjectId(editing.projectId)
      setAmount(editing.amount.toString())
      setCurrency(editing.currency)
      setMethod(editing.method)
      setStatus(editing.status)
      setDate(editing.date.slice(0, 10))
      setReferenceNumber(editing.referenceNumber ?? '')
      setNote(editing.note ?? '')
    } else {
      setProjectId(project?.id ?? defaultProjectId ?? '')
      setAmount('')
      setCurrency(project?.currency ?? 'EGP')
      setMethod('cash')
      setStatus('confirmed')
      setDate(new Date().toISOString().slice(0, 10))
      setReferenceNumber('')
      setNote('')
    }
    setErrors({})
  }, [open, editing, project, defaultProjectId])

  if (!open) return null

  const selectedProject = project ?? projects?.find((p) => p.id === projectId)

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!projectId) next.projectId = 'اختر المشروع.'
    const amt = Number(amount)
    if (!amount.trim() || !Number.isFinite(amt) || amt <= 0) {
      next.amount = 'المبلغ يجب أن يكون رقماً أكبر من صفر.'
    }
    if (!date) next.date = 'تاريخ الدفعة مطلوب.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || !validate()) return
    setSaving(true)
    const input: PaymentInput = {
      projectId,
      amount: Number(amount),
      currency,
      method,
      status,
      date,
      referenceNumber: referenceNumber.trim() || undefined,
      note: note.trim() || undefined,
    }
    try {
      if (editing) {
        await updatePayment(editing.id, input)
        toast.success('تم تحديث الدفعة')
      } else {
        await createPayment(input)
        toast.success('تم تسجيل الدفعة')
      }
      await revalidateAll()
      onClose()
    } catch (err) {
      toast.error('فشل حفظ الدفعة', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card className="w-full max-w-lg">
        <CardContent className="space-y-4 p-6">
          <h3 className="text-lg font-extrabold text-foreground">
            {editing ? 'تعديل دفعة' : 'تسجيل دفعة جديدة'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!project && projects && (
              <div className="space-y-1.5">
                <Label htmlFor="pay-project">المشروع *</Label>
                <Select
                  id="pay-project"
                  value={projectId}
                  onChange={(e) => {
                    setProjectId(e.target.value)
                    const p = projects.find((x) => x.id === e.target.value)
                    if (p?.currency) setCurrency(p.currency)
                  }}
                >
                  <option value="">اختر مشروعاً…</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                {errors.projectId && (
                  <p className="text-xs font-medium text-danger">{errors.projectId}</p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pay-amount">المبلغ *</Label>
                <Input
                  id="pay-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  className="text-left"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                />
                {errors.amount && (
                  <p className="text-xs font-medium text-danger">{errors.amount}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-currency">العملة</Label>
                <Select
                  id="pay-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-date">تاريخ الدفع *</Label>
                <Input
                  id="pay-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
                {errors.date && (
                  <p className="text-xs font-medium text-danger">{errors.date}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-method">طريقة الدفع</Label>
                <Select
                  id="pay-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-status">الحالة</Label>
                <Select
                  id="pay-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                >
                  {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {PAYMENT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-ref">المرجع / رقم العملية</Label>
                <Input
                  id="pay-ref"
                  dir="ltr"
                  className="text-left"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="اختياري"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-note">ملاحظات</Label>
              <Textarea
                id="pay-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="تفاصيل إضافية عن الدفعة…"
              />
            </div>

            {selectedProject?.price != null && status === 'confirmed' && (
              <p className="rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
                السعر المتفق عليه للمشروع: {selectedProject.price}{' '}
                {selectedProject.currency ?? 'EGP'}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {editing ? 'حفظ التغييرات' : 'تسجيل الدفعة'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
