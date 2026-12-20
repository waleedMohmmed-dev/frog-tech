'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { PaymentDialog } from '@/components/finances/payment-dialog'
import { usePayments, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import { deletePayment, updateProject } from '@/lib/repo'
import { computeProjectFinance } from '@/lib/finance'
import { formatDate, formatMoney } from '@/lib/utils'
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PROJECT_PAYMENT_STATE_LABELS,
  SUPPORTED_CURRENCIES,
  type Payment,
  type Project,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const STATUS_BADGE: Record<
  Payment['status'],
  'success' | 'warning' | 'default'
> = {
  confirmed: 'success',
  pending: 'warning',
  cancelled: 'default',
}

const STATE_BADGE: Record<
  ReturnType<typeof computeProjectFinance>['state'],
  'default' | 'primary' | 'success' | 'warning' | 'danger'
> = {
  unpaid: 'default',
  partial: 'warning',
  fully_paid: 'success',
  overpaid: 'danger',
}

function SummaryItem({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-surface p-3">
      <p className="text-[11px] font-bold text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-sm', strong ? 'font-extrabold text-foreground' : 'font-bold text-foreground')} dir="ltr">
        {value}
      </p>
    </div>
  )
}

export function FinanceTab({ project }: { project: Project }) {
  const { data: payments, isLoading } = usePayments()
  const projectPayments = useMemo(
    () => (payments ?? []).filter((p) => p.projectId === project.id),
    [payments, project.id],
  )
  const finance = useMemo(
    () => computeProjectFinance(project, projectPayments),
    [project, projectPayments],
  )

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Agreement editing
  const [agreementOpen, setAgreementOpen] = useState(false)
  const [agreedPrice, setAgreedPrice] = useState('')
  const [agreedCurrency, setAgreedCurrency] = useState('EGP')
  const [agreementSaving, setAgreementSaving] = useState(false)
  const [agreementError, setAgreementError] = useState('')

  function openAgreement() {
    setAgreedPrice(project.price?.toString() ?? '')
    setAgreedCurrency(project.currency ?? 'EGP')
    setAgreementError('')
    setAgreementOpen(true)
  }

  async function saveAgreement(e: React.FormEvent) {
    e.preventDefault()
    const value = agreedPrice.trim() ? Number(agreedPrice) : undefined
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      setAgreementError('السعر يجب أن يكون رقماً غير سالب.')
      return
    }
    setAgreementSaving(true)
    try {
      await updateProject(project.id, {
        price: value,
        currency: agreedCurrency || undefined,
      })
      await revalidateProjects()
      await revalidateAll()
      toast.success('تم تحديث الاتفاق المالي')
      setAgreementOpen(false)
    } catch (err) {
      toast.error('فشل حفظ الاتفاق المالي', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setAgreementSaving(false)
    }
  }

  async function handleDeletePayment() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deletePayment(deleteTarget.id)
      await revalidateAll()
      toast.success('تم حذف الدفعة')
      setDeleteTarget(null)
    } catch {
      toast.error('فشل حذف الدفعة')
    } finally {
      setDeleting(false)
    }
  }

  const cur = finance.currency
  const overpaidMinor =
    finance.state === 'overpaid' && finance.price != null
      ? finance.paidMinor - Math.round(finance.price * 100)
      : 0

  return (
    <div className="space-y-5">
      {/* Agreement */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Wallet className="size-4 text-primary" />
            الاتفاق المالي
          </CardTitle>
          <Button variant="outline" size="sm" onClick={openAgreement}>
            <Pencil className="size-4" />
            {project.price != null ? 'تعديل السعر' : 'تحديد السعر'}
          </Button>
        </CardHeader>
        <CardContent>
          {project.price != null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryItem
                label="السعر المتفق عليه"
                value={formatMoney(project.price, cur)}
                strong
              />
              <SummaryItem label="المبلغ المدفوع" value={formatMoney(finance.paid, cur)} />
              <SummaryItem
                label="الرصيد المتبقي"
                value={finance.balance != null ? formatMoney(Math.max(0, finance.balance), cur) : '—'}
              />
              <SummaryItem
                label="حالة السداد"
                value={PROJECT_PAYMENT_STATE_LABELS[finance.state]}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              لم يُحدد سعر متفق عليه بعد. حدد السعر لتتبع الرصيد وحالة السداد،
              أو سجّل دفعات مباشرة.
            </p>
          )}

          {finance.hasAgreement && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-muted-foreground">تقدم السداد</span>
                <span className="text-primary" dir="ltr">
                  {finance.progressPct ?? 0}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    finance.state === 'overpaid' ? 'bg-danger' : 'bg-primary',
                  )}
                  style={{ width: `${Math.min(100, finance.progressPct ?? 0)}%` }}
                />
              </div>
            </div>
          )}

          {overpaidMinor > 0 && (
            <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-danger">
              <AlertTriangle className="size-3.5" />
              إجمالي المدفوعات المؤكدة يتجاوز السعر المتفق عليه بمقدار{' '}
              {formatMoney(overpaidMinor / 100, cur)}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Payment history */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>سجل المدفوعات</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditingPayment(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" />
            تسجيل دفعة
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
            </div>
          ) : projectPayments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <Wallet className="mx-auto mb-3 size-10 text-muted-foreground/40" />
              <p className="text-sm font-bold text-foreground">لا توجد مدفوعات بعد</p>
              <p className="mt-1 text-xs text-muted-foreground">
                سجّل أول دفعة لهذا المشروع — فقط الدفعات «المؤكدة» تُحتسب كمبالغ مستلمة.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {projectPayments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-foreground" dir="ltr">
                        {formatMoney(p.amount, p.currency)}
                      </span>
                      <Badge variant={STATUS_BADGE[p.status]}>
                        {PAYMENT_STATUS_LABELS[p.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(p.date)} · {PAYMENT_METHOD_LABELS[p.method]}
                      {p.referenceNumber ? ` · مرجع: ${p.referenceNumber}` : ''}
                      {p.note ? ` · ${p.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPayment(p)
                        setDialogOpen(true)
                      }}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="تعديل"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-danger"
                      title="حذف"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Add/edit payment dialog */}
      <PaymentDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false)
          setEditingPayment(null)
        }}
        project={project}
        editing={editingPayment}
      />

      {/* Agreement dialog */}
      {agreementOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 p-6">
              <h3 className="text-lg font-extrabold text-foreground">الاتفاق المالي</h3>
              <form onSubmit={saveAgreement} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="agreed-price">السعر المتفق عليه</Label>
                  <Input
                    id="agreed-price"
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    className="text-left"
                    value={agreedPrice}
                    onChange={(e) => setAgreedPrice(e.target.value)}
                    placeholder="اتركه فارغاً لإزالة السعر"
                  />
                  {agreementError && (
                    <p className="text-xs font-medium text-danger">{agreementError}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="agreed-currency">العملة</Label>
                  <Select
                    id="agreed-currency"
                    value={agreedCurrency}
                    onChange={(e) => setAgreedCurrency(e.target.value)}
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAgreementOpen(false)}
                    disabled={agreementSaving}
                  >
                    إلغاء
                  </Button>
                  <Button type="submit" disabled={agreementSaving}>
                    {agreementSaving && <Loader2 className="size-4 animate-spin" />}
                    حفظ
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف الدفعة"
        description={`هل أنت متأكد من حذف دفعة بمبلغ ${deleteTarget ? formatMoney(deleteTarget.amount, deleteTarget.currency) : ''}؟ سيُعاد حساب أرصدة المشروع فوراً.`}
        confirmLabel="حذف"
        danger
        busy={deleting}
        onConfirm={handleDeletePayment}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
