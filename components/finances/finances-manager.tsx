'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { PaymentDialog } from '@/components/finances/payment-dialog'
import {
  useClients,
  usePayments,
  useProjects,
  revalidateAll,
} from '@/hooks/use-data'
import { deletePayment, projectClientName } from '@/lib/repo'
import {
  computeFinanceFor,
  pendingPayments,
  sumByCurrency,
  toMajor,
  toMinor,
} from '@/lib/finance'
import { formatDate, formatMoney } from '@/lib/utils'
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PROJECT_PAYMENT_STATE_LABELS,
  type Payment,
  type PaymentMethod,
  type PaymentStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const PAY_BADGE: Record<PaymentStatus, 'success' | 'warning' | 'default'> = {
  confirmed: 'success',
  pending: 'warning',
  cancelled: 'default',
}

function MoneyLine({
  label,
  minor,
  className,
}: {
  label: string
  minor: Map<string, number>
  className?: string
}) {
  if (minor.size === 0) {
    return <p className={cn('text-xs text-muted-foreground', className)}>—</p>
  }
  return (
    <div className={cn('space-y-0.5', className)}>
      {[...minor.entries()].map(([cur, val]) => (
        <p key={cur} className="text-sm font-bold text-foreground" dir="ltr">
          {formatMoney(toMajor(val), cur)}
        </p>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function FinancesManager() {
  const { data: payments, isLoading: paymentsLoading } = usePayments()
  const { data: projects } = useProjects()
  const { data: clients } = useClients()

  const [search, setSearch] = useState('')
  const [filterProject, setFilterProject] = useState('')
  const [filterClient, setFilterClient] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterMethod, setFilterMethod] = useState('')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null)
  const [deleting, setDeleting] = useState(false)

  const projectList = projects ?? []
  const clientList = clients ?? []
  const paymentList = payments ?? []

  const projectName = useMemo(
    () => new Map(projectList.map((p) => [p.id, p.name])),
    [projectList],
  )
  const projectById = useMemo(
    () => new Map(projectList.map((p) => [p.id, p])),
    [projectList],
  )

  // ---------- Aggregates (confirmed payments only for revenue) ----------
  const aggregates = useMemo(() => {
    const allProjectPayments = paymentList
    const totalValue = new Map<string, number>()
    const totalReceived = new Map<string, number>()
    const totalOutstanding = new Map<string, number>()

    for (const p of projectList) {
      const currency = p.currency ?? 'EGP'
      const pPays = allProjectPayments.filter((x) => x.projectId === p.id)
      const fin = computeFinanceFor(p.price, currency, pPays)
      if (fin.hasAgreement) {
        totalValue.set(fin.currency, (totalValue.get(fin.currency) ?? 0) + toMinor(fin.price!))
        totalReceived.set(fin.currency, (totalReceived.get(fin.currency) ?? 0) + fin.paidMinor)
        const outstanding = Math.max(0, toMinor(fin.price!) - fin.paidMinor)
        totalOutstanding.set(
          fin.currency,
          (totalOutstanding.get(fin.currency) ?? 0) + outstanding,
        )
      } else {
        // No agreement: still count confirmed receipts.
        const received = sumByCurrency(pPays).get(currency) ?? 0
        if (received > 0) {
          totalReceived.set(currency, (totalReceived.get(currency) ?? 0) + received)
        }
      }
    }

    const pendingMinor = new Map<string, number>()
    for (const p of pendingPayments(paymentList)) {
      pendingMinor.set(p.currency, (pendingMinor.get(p.currency) ?? 0) + toMinor(p.amount))
    }

    return { totalValue, totalReceived, totalOutstanding, pendingMinor }
  }, [projectList, paymentList])

  const outstandingProjects = useMemo(() => {
    return projectList
      .map((p) => {
        const pPays = paymentList.filter((x) => x.projectId === p.id)
        return { project: p, finance: computeFinanceFor(p.price, p.currency ?? 'EGP', pPays) }
      })
      .filter(({ finance }) => finance.balance != null && finance.balance > 0)
      .sort((a, b) => (b.finance.balance ?? 0) - (a.finance.balance ?? 0))
  }, [projectList, paymentList])

  // ---------- Filtered payment table ----------
  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase()
    return paymentList.filter((p) => {
      if (filterProject && p.projectId !== filterProject) return false
      if (filterClient) {
        const effectiveClient = p.clientId ?? projectById.get(p.projectId)?.clientId
        if (effectiveClient !== filterClient) return false
      }
      if (filterStatus && p.status !== filterStatus) return false
      if (filterMethod && p.method !== filterMethod) return false
      if (filterFrom && p.date.slice(0, 10) < filterFrom) return false
      if (filterTo && p.date.slice(0, 10) > filterTo) return false
      if (q) {
        const hay = [
          p.referenceNumber ?? '',
          p.note ?? '',
          projectName.get(p.projectId) ?? '',
          p.amount.toString(),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    paymentList,
    search,
    filterProject,
    filterClient,
    filterStatus,
    filterMethod,
    filterFrom,
    filterTo,
    projectName,
    projectById,
  ])

  const recentPayments = paymentList.slice(0, 6)

  const hasFilters =
    search || filterProject || filterClient || filterStatus || filterMethod || filterFrom || filterTo

  function clearFilters() {
    setSearch('')
    setFilterProject('')
    setFilterClient('')
    setFilterStatus('')
    setFilterMethod('')
    setFilterFrom('')
    setFilterTo('')
  }

  async function handleDelete() {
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

  const loading = paymentsLoading

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">مالية المشاريع</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            الأسعار المتفق عليها والمدفوعات والأرصدة — محسوبة من سجلات الدفع الفعلية.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingPayment(null)
            setDialogOpen(true)
          }}
        >
          <Plus className="size-4" />
          تسجيل دفعة
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> جارٍ تحميل البيانات المالية…
        </div>
      ) : (
        <>
          {/* Overview cards — per currency, never mixed */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-bold text-muted-foreground">إجمالي قيمة المشاريع</p>
                <div className="mt-2">
                  <MoneyLine label="value" minor={aggregates.totalValue} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-bold text-muted-foreground">الإيرادات المستلمة</p>
                <div className="mt-2">
                  <MoneyLine label="received" minor={aggregates.totalReceived} />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">الدفعات المؤكدة فقط</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-bold text-muted-foreground">أرصدة مستحقة</p>
                <div className="mt-2">
                  <MoneyLine label="outstanding" minor={aggregates.totalOutstanding} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-bold text-muted-foreground">مدفوعات معلّقة</p>
                <div className="mt-2">
                  <MoneyLine label="pending" minor={aggregates.pendingMinor} />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">لا تُحتسب كمستلمة</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Outstanding projects */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-amber-500" />
                  مشاريع بأرصدة مستحقة
                </CardTitle>
              </CardHeader>
              <CardContent>
                {outstandingProjects.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    لا توجد أرصدة مستحقة
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {outstandingProjects.slice(0, 8).map(({ project, finance }) => (
                      <li key={project.id}>
                        <Link
                          href={`/projects/${project.id}?tab=finance`}
                          className="block rounded-lg border border-border p-3 transition-colors hover:bg-surface"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-foreground">
                              {project.name}
                            </p>
                            <Badge variant="warning">{PROJECT_PAYMENT_STATE_LABELS[finance.state]}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                            متبقٍ {formatMoney(finance.balance ?? 0, finance.currency)}
                            {finance.progressPct != null && ` · ${finance.progressPct}% مدفوع`}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Recent payments */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Clock className="size-4 text-primary" />
                  أحدث المدفوعات
                </CardTitle>
                <Link href={`/projects`}>
                  <Button variant="ghost" size="sm">
                    المشاريع
                    <ArrowLeft className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {recentPayments.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-8 text-center">
                    <Wallet className="mx-auto mb-3 size-10 text-muted-foreground/40" />
                    <p className="text-sm font-bold text-foreground">لا توجد مدفوعات بعد</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      سجّل أول دفعة من زر «تسجيل دفعة» أو من تبويب «المالية» في أي مشروع.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {recentPayments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <Link
                            href={`/projects/${p.projectId}?tab=finance`}
                            className="block truncate text-sm font-bold text-foreground hover:text-primary"
                          >
                            {projectName.get(p.projectId) ?? 'مشروع محذوف'}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(p.date)} · {PAYMENT_METHOD_LABELS[p.method]}
                            {p.referenceNumber ? ` · ${p.referenceNumber}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold" dir="ltr">
                            {formatMoney(p.amount, p.currency)}
                          </span>
                          <Badge variant={PAY_BADGE[p.status]}>
                            {PAYMENT_STATUS_LABELS[p.status]}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Payment history with filters */}
          <Card>
            <CardHeader>
              <CardTitle>سجل المدفوعات</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <div className="relative sm:col-span-2 lg:col-span-1 xl:col-span-2">
                  <Search className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="بحث بالمرجع أو الملاحظة أو المشروع…"
                    className="pe-9"
                  />
                </div>
                <Select value={filterProject} onChange={(e) => setFilterProject(e.target.value)}>
                  <option value="">كل المشاريع</option>
                  {projectList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                <Select value={filterClient} onChange={(e) => setFilterClient(e.target.value)}>
                  <option value="">كل العملاء</option>
                  {clientList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                  <option value="">كل الحالات</option>
                  {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {PAYMENT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
                <Select value={filterMethod} onChange={(e) => setFilterMethod(e.target.value)}>
                  <option value="">كل الطرق</option>
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </Select>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={filterFrom}
                    onChange={(e) => setFilterFrom(e.target.value)}
                    title="من تاريخ"
                  />
                  <Input
                    type="date"
                    value={filterTo}
                    onChange={(e) => setFilterTo(e.target.value)}
                    title="إلى تاريخ"
                  />
                </div>
              </div>

              {hasFilters && (
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {filteredPayments.length} نتيجة من {paymentList.length} دفعة
                  </p>
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    مسح الفلاتر
                  </Button>
                </div>
              )}

              {paymentList.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-10 text-center">
                  <Wallet className="mx-auto mb-3 size-10 text-muted-foreground/40" />
                  <p className="font-bold text-foreground">لا توجد مدفوعات مسجلة</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    ابدأ بتسجيل دفعة لمشروع من زر «تسجيل دفعة».
                  </p>
                </div>
              ) : filteredPayments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <Search className="mx-auto mb-3 size-8 text-muted-foreground/40" />
                  <p className="text-sm font-bold text-foreground">لا توجد نتائج مطابقة</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
                    مسح الفلاتر
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th className="py-2 pe-3 text-start font-bold">المشروع</th>
                        <th className="py-2 pe-3 text-start font-bold">المبلغ</th>
                        <th className="py-2 pe-3 text-start font-bold">التاريخ</th>
                        <th className="py-2 pe-3 text-start font-bold">الطريقة</th>
                        <th className="py-2 pe-3 text-start font-bold">الحالة</th>
                        <th className="py-2 pe-3 text-start font-bold">المرجع</th>
                        <th className="py-2 text-start font-bold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredPayments.map((p) => {
                        const project = projectById.get(p.projectId)
                        const clientName = project
                          ? projectClientName(project, clientList)
                          : '—'
                        return (
                          <tr key={p.id} className={cn(p.status === 'cancelled' && 'opacity-60')}>
                            <td className="py-2.5 pe-3">
                              <Link
                                href={`/projects/${p.projectId}?tab=finance`}
                                className="font-bold text-foreground hover:text-primary"
                              >
                                {projectName.get(p.projectId) ?? 'محذوف'}
                              </Link>
                              {clientName !== '—' && (
                                <p className="text-[11px] text-muted-foreground">{clientName}</p>
                              )}
                            </td>
                            <td className="py-2.5 pe-3 font-extrabold" dir="ltr">
                              {formatMoney(p.amount, p.currency)}
                            </td>
                            <td className="py-2.5 pe-3 text-muted-foreground">
                              {formatDate(p.date)}
                            </td>
                            <td className="py-2.5 pe-3 text-muted-foreground">
                              {PAYMENT_METHOD_LABELS[p.method]}
                            </td>
                            <td className="py-2.5 pe-3">
                              <Badge variant={PAY_BADGE[p.status]}>
                                {PAYMENT_STATUS_LABELS[p.status]}
                              </Badge>
                            </td>
                            <td className="py-2.5 pe-3 text-xs text-muted-foreground" dir="ltr">
                              {p.referenceNumber || '—'}
                            </td>
                            <td className="py-2.5">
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
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Add/edit payment */}
      <PaymentDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false)
          setEditingPayment(null)
        }}
        editing={editingPayment}
        projects={projectList}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف الدفعة"
        description={`هل أنت متأكد من حذف دفعة بمبلغ ${deleteTarget ? formatMoney(deleteTarget.amount, deleteTarget.currency) : ''}؟ سيُعاد حساب الأرصدة فوراً.`}
        confirmLabel="حذف"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
