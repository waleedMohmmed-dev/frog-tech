'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Banknote,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Search,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { usePayments, useProjects, revalidateAll } from '@/hooks/use-data'
import { isConfirmedPayment, syncProjectPricePayments } from '@/lib/repo'
import { formatDate, formatMoney } from '@/lib/utils'
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  type PaymentStatus,
  type ProjectStatus,
} from '@/lib/types'

const STATUS_BADGE: Record<string, 'success' | 'warning' | 'danger'> = {
  confirmed: 'success',
  pending: 'warning',
  cancelled: 'danger',
}

const PROJECT_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

export function MoneyManager() {
  const { data: payments, isLoading: paymentsLoading } = usePayments()
  const { data: projects, isLoading: projectsLoading } = useProjects()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | string>('all')

  // Reconcile project-price mirrors once for projects saved before this feature.
  useEffect(() => {
    let cancelled = false
    void syncProjectPricePayments().then(() => {
      if (!cancelled) void revalidateAll()
    })
    return () => {
      cancelled = true
    }
  }, [])

  const projectById = useMemo(
    () => new Map((projects ?? []).map((p) => [p.id, p])),
    [projects],
  )

  const confirmed = useMemo(
    () => (payments ?? []).filter(isConfirmedPayment),
    [payments],
  )

  // Totals per currency — never mixed.
  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of confirmed) {
      map.set(p.currency, (map.get(p.currency) ?? 0) + p.amount)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [confirmed])

  const paidProjectIds = useMemo(
    () => new Set(confirmed.map((p) => p.projectId)),
    [confirmed],
  )

  const completedCount =
    projects?.filter((p) => p.status === 'completed').length ?? 0

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (payments ?? []).filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      const project = projectById.get(p.projectId)
      return (
        (project?.name ?? '').toLowerCase().includes(q) ||
        (p.note ?? '').toLowerCase().includes(q) ||
        (p.referenceNumber ?? '').toLowerCase().includes(q)
      )
    })
  }, [payments, projectById, search, statusFilter])

  const loading = paymentsLoading || projectsLoading

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wallet className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-extrabold text-foreground" dir="ltr">
                {totalsByCurrency.length === 0
                  ? '—'
                  : totalsByCurrency
                      .map(([cur, amt]) => formatMoney(amt, cur))
                      .join(' · ')}
              </p>
              <p className="text-xs font-medium text-muted-foreground">الفلوس المستلمة</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Banknote className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{paidProjectIds.size}</p>
              <p className="text-xs font-medium text-muted-foreground">
                مشاريع لها مبلغ
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{completedCount}</p>
              <p className="text-xs font-medium text-muted-foreground">مشاريع مكتملة</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FolderKanban className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">
                {projects?.length ?? 0}
              </p>
              <p className="text-xs font-medium text-muted-foreground">إجمالي المشاريع</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>سجل الفلوس</CardTitle>
          <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-md">
            <div className="relative min-w-40 flex-1">
              <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم المشروع…"
                className="ps-9"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
              aria-label="تصفية حسب الحالة"
            >
              <option value="all">كل الحالات</option>
              <option value="confirmed">مؤكد</option>
              <option value="pending">قيد الانتظار</option>
              <option value="cancelled">ملغي</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-10 text-center">
              <Wallet className="mx-auto mb-3 size-10 text-muted-foreground/40" />
              <p className="text-sm font-bold text-foreground">
                {payments?.length === 0 ? 'لا توجد مدفوعات مسجلة بعد' : 'لا توجد نتائج'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {payments?.length === 0
                  ? 'المدفوعات المسجلة سابقاً تظهر هنا تلقائياً.'
                  : 'جرّب تعديل البحث أو الفلتر.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((p) => {
                const project = projectById.get(p.projectId)
                const statusLabel =
                  PAYMENT_STATUS_LABELS[p.status as PaymentStatus] ?? p.status
                return (
                  <li key={p.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      {project ? (
                        <Link
                          href={`/projects/${project.id}`}
                          className="block truncate text-sm font-bold text-foreground hover:text-primary"
                        >
                          {project.name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-bold text-foreground">
                          مشروع محذوف
                        </p>
                      )}
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span>{formatDate(p.date)}</span>
                        <span>·</span>
                        <span>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
                        {p.source === 'project_price' && (
                          <>
                            <span>·</span>
                            <span className="text-primary">سعر المشروع</span>
                          </>
                        )}
                        {project && (
                          <>
                            <span>·</span>
                            <Badge
                              variant={PROJECT_BADGE[project.status]}
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {PROJECT_STATUS_LABELS[project.status]}
                            </Badge>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-extrabold text-foreground" dir="ltr">
                        {formatMoney(p.amount, p.currency)}
                      </span>
                      <Badge variant={STATUS_BADGE[p.status] ?? 'warning'} className="px-1.5 py-0 text-[10px]">
                        {statusLabel}
                      </Badge>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        «الفلوس المستلمة» بتحسب أسعار المشاريع المسجلة في صفحة المشاريع +
        الدفعات المؤكدة — كل عملة بتتعرض لوحدها. سعر أي مشروع بيتحدث تلقائياً
        في الصفحة دي أول ما تعدّله أو تغيّر سعره.
      </p>
    </div>
  )
}
