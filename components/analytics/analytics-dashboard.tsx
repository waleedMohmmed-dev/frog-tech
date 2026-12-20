'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  Banknote,
  CheckCircle2,
  Flag,
  FolderKanban,
  Hourglass,
  Loader2,
  PauseCircle,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  CountBars,
  Donut,
  GroupedBars,
  MoneyBars,
  TrendChart,
  seriesColor,
} from '@/components/analytics/charts'
import {
  useAllMilestones,
  useAllTimelineEvents,
  useClients,
  usePayments,
  useProjects,
} from '@/hooks/use-data'
import { computeAnalytics, resolvePeriod, type PeriodPreset } from '@/lib/analytics'
import { toMajor } from '@/lib/finance'
import { formatMoney } from '@/lib/utils'
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const PERIODS: { id: PeriodPreset; label: string }[] = [
  { id: 'today', label: 'اليوم' },
  { id: '7d', label: '7 أيام' },
  { id: '30d', label: '30 يوم' },
  { id: 'this_month', label: 'هذا الشهر' },
  { id: 'last_month', label: 'الشهر الماضي' },
  { id: 'this_year', label: 'هذا العام' },
  { id: 'all', label: 'الكل' },
  { id: 'custom', label: 'مخصص' },
]

const STATUS_COLORS: Record<ProjectStatus, string> = {
  in_progress: '#08808c',
  completed: '#16a34a',
  on_hold: '#d97706',
  cancelled: '#dc2626',
}

function MoneyList({
  minor,
  currencies,
}: {
  minor: Map<string, number>
  currencies: string[]
}) {
  if (minor.size === 0) return <p className="text-sm text-muted-foreground">—</p>
  return (
    <div className="space-y-0.5">
      {currencies
        .filter((c) => minor.has(c))
        .map((c) => (
          <p key={c} className="text-sm font-extrabold text-foreground" dir="ltr">
            {formatMoney(toMajor(minor.get(c)!), c)}
          </p>
        ))}
    </div>
  )
}

function KpiCard({
  label,
  icon: Icon,
  children,
}: {
  label: string
  icon: React.ElementType
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className="size-4 text-primary" />
          <p className="text-[11px] font-bold">{label}</p>
        </div>
        <div className="mt-2">{children}</div>
      </CardContent>
    </Card>
  )
}

export function AnalyticsDashboard() {
  const { data: projects, isLoading: pLoad } = useProjects()
  const { data: clients } = useClients()
  const { data: payments } = usePayments()
  const { data: milestones } = useAllMilestones()
  const { data: timelineEvents } = useAllTimelineEvents()

  const [preset, setPreset] = useState<PeriodPreset>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [clientFilter, setClientFilter] = useState('')
  const [currencyFilter, setCurrencyFilter] = useState('')

  const range = useMemo(
    () => resolvePeriod(preset, customFrom, customTo),
    [preset, customFrom, customTo],
  )

  const result = useMemo(
    () =>
      computeAnalytics(
        projects ?? [],
        clients ?? [],
        payments ?? [],
        milestones ?? [],
        timelineEvents ?? [],
        {
          range,
          status: (statusFilter || undefined) as ProjectStatus | undefined,
          category: categoryFilter || undefined,
          clientId: clientFilter || undefined,
          currency: currencyFilter || undefined,
        },
      ),
    [
      projects,
      clients,
      payments,
      milestones,
      timelineEvents,
      range,
      statusFilter,
      categoryFilter,
      clientFilter,
      currencyFilter,
    ],
  )

  const loading = pLoad
  const kpis = result.kpis

  // Money display currencies: selected currency, else all that have data.
  const moneyCurrencies = currencyFilter
    ? [currencyFilter]
    : result.currencyList.filter(
        (c) =>
          kpis.revenueAllTimeByCurrency.has(c) ||
          kpis.outstandingByCurrency.has(c) ||
          kpis.avgProjectValueByCurrency.has(c),
      )

  // Trend chart points per currency (never mixed on one axis).
  const trendHasData = result.revenueTrend.some((m) =>
    [...m.byCurrency.values()].some((v) => v > 0),
  )
  const trendPoints = result.revenueTrend.map((m) => ({
    label: m.label,
    values: [...m.byCurrency.entries()].map(([currency, minor]) => ({
      currency,
      value: toMajor(minor),
    })),
  }))

  const projectsTrendHasData = result.projectsTrend.some(
    (m) => m.created > 0 || m.completed > 0,
  )

  const statusSegments = result.statusDist
    .filter((s) => s.count > 0)
    .map((s) => ({
      label: PROJECT_STATUS_LABELS[s.status],
      value: s.count,
      color: STATUS_COLORS[s.status],
    }))

  const paymentSegments = [
    { label: 'مؤكد', value: result.paymentStatusDist.confirmed, color: '#16a34a' },
    { label: 'قيد الانتظار', value: result.paymentStatusDist.pending, color: '#d97706' },
    { label: 'ملغي', value: result.paymentStatusDist.cancelled, color: '#dc2626' },
  ].filter((s) => s.value > 0)

  const progressItems = result.progressDist.filter((d) => d.count > 0)

  // Revenue breakdown helpers — per selected currency or per-currency sections.
  function moneyItemsFor(
    rows: { id: string; name: string; byCurrency: Map<string, number> }[],
    currency: string,
  ) {
    return rows
      .map((r) => ({ id: r.id, name: r.name, amount: toMajor(r.byCurrency.get(currency) ?? 0) }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount)
  }

  const revenueCurrencies = currencyFilter
    ? [currencyFilter]
    : [...new Set(result.revenueByClient.flatMap((r) => [...r.byCurrency.keys()]))].sort()

  const categoriesPresent = [
    ...new Set((projects ?? []).map((p) => p.category).filter(Boolean)),
  ] as string[]

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل البيانات…
      </div>
    )
  }

  const empty = kpis.totalProjects === 0 && (payments ?? []).length === 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">تحليلات الأعمال</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          مؤشرات حقيقية محسوبة من مشاريعك وعملائك ومدفوعاتك — للفترة: {range.label}
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="flex flex-wrap gap-1 sm:col-span-2 lg:col-span-3 xl:col-span-6">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                  preset === p.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                title="من تاريخ"
              />
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                title="إلى تاريخ"
              />
            </>
          )}
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">كل الحالات</option>
            {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">كل التصنيفات</option>
            {categoriesPresent.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            {PROJECT_CATEGORIES.filter((c) => !categoriesPresent.includes(c)).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
            <option value="">كل العملاء</option>
            {(clients ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)}>
            <option value="">كل العملات</option>
            {result.currencyList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {empty ? (
        <Card>
          <CardContent className="flex flex-col items-center p-12 text-center">
            <TrendingUp className="mb-3 size-12 text-muted-foreground/40" />
            <p className="font-extrabold text-foreground">لا توجد بيانات بعد</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              ستظهر هنا التحليلات تلقائياً فور إضافة مشاريع أو تسجيل مدفوعات.
            </p>
            <div className="mt-4 flex gap-2">
              <Link href="/projects/new">
                <Button size="sm">إضافة مشروع</Button>
              </Link>
              <Link href="/finances">
                <Button size="sm" variant="outline">
                  تسجيل دفعة
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="إجمالي المشاريع" icon={FolderKanban}>
              <p className="text-2xl font-extrabold text-foreground">{kpis.totalProjects}</p>
            </KpiCard>
            <KpiCard label="نشطة" icon={TrendingUp}>
              <p className="text-2xl font-extrabold text-foreground">{kpis.activeProjects}</p>
            </KpiCard>
            <KpiCard label="مكتملة" icon={CheckCircle2}>
              <p className="text-2xl font-extrabold text-foreground">{kpis.completedProjects}</p>
              <p className="text-[11px] text-muted-foreground">
                {kpis.completionRate != null ? `معدل الإنجاز ${kpis.completionRate}%` : '—'}
              </p>
            </KpiCard>
            <KpiCard label="معلّقة / ملغاة" icon={PauseCircle}>
              <p className="text-2xl font-extrabold text-foreground">
                {kpis.onHoldProjects}
                <span className="mx-1 text-muted-foreground">/</span>
                {kpis.cancelledProjects}
              </p>
            </KpiCard>
            <KpiCard label="متوسط مدة الإنجاز" icon={Hourglass}>
              <p className="text-2xl font-extrabold text-foreground" dir="ltr">
                {kpis.avgCompletionDays != null ? `${kpis.avgCompletionDays} يوم` : '—'}
              </p>
            </KpiCard>
            <KpiCard label="معالم متأخرة" icon={Flag}>
              <p className="text-2xl font-extrabold text-foreground">{result.milestoneStats.overdue}</p>
              <p className="text-[11px] text-muted-foreground">
                {result.milestoneStats.completed}/{result.milestoneStats.total} مكتمل
              </p>
            </KpiCard>
          </div>

          {/* Money KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <Wallet className="size-4 text-primary" /> إيرادات الفترة ({range.label})
                </p>
                <div className="mt-2">
                  <MoneyList

                    minor={kpis.revenueInPeriodByCurrency}
                    currencies={moneyCurrencies}
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">مدفوعات مؤكدة فقط</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <Banknote className="size-4 text-primary" /> إجمالي الإيرادات المؤكدة
                </p>
                <div className="mt-2">
                  <MoneyList

                    minor={kpis.revenueAllTimeByCurrency}
                    currencies={moneyCurrencies}
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <Hourglass className="size-4 text-primary" /> أرصدة مستحقة
                </p>
                <div className="mt-2">
                  <MoneyList

                    minor={kpis.outstandingByCurrency}
                    currencies={moneyCurrencies}
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <TrendingUp className="size-4 text-primary" /> متوسط قيمة المشروع
                </p>
                <div className="mt-2">
                  <MoneyList

                    minor={kpis.avgProjectValueByCurrency}
                    currencies={moneyCurrencies}
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  معلّقة: {result.paymentStatusDist.pending} · ملغاة:{' '}
                  {result.paymentStatusDist.cancelled}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts row 1 */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>الإيراد خلال الفترة</CardTitle>
              </CardHeader>
              <CardContent>
                {!trendHasData ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    لا توجد إيرادات مؤكدة في هذه الفترة.
                  </p>
                ) : (
                  moneyCurrencies
                    .filter((c) =>
                      result.revenueTrend.some((m) => (m.byCurrency.get(c) ?? 0) > 0),
                    )
                    .map((cur) => (
                      <div key={cur} className="mb-4 last:mb-0">
                        <p className="mb-1 text-xs font-extrabold text-muted-foreground" dir="ltr">
                          {cur}
                        </p>
                        <TrendChart
                          points={trendPoints}
                          currencies={[cur]}
                        />
                      </div>
                    ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>المشاريع عبر الوقت</CardTitle>
              </CardHeader>
              <CardContent>
                {!projectsTrendHasData ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    لا توجد مشاريع في هذه الفترة.
                  </p>
                ) : (
                  <GroupedBars
                    points={result.projectsTrend}
                    series={[
                      {
                        name: 'أُنشئت',
                        values: result.projectsTrend.map((m) => m.created),
                        color: '#08808c',
                      },
                      {
                        name: 'اكتملت',
                        values: result.projectsTrend.map((m) => m.completed),
                        color: '#16a34a',
                      },
                    ]}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {/* Charts row 2 */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>حالات المشاريع</CardTitle>
              </CardHeader>
              <CardContent>
                {statusSegments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بيانات.</p>
                ) : (
                  <Donut segments={statusSegments} />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>حالات المدفوعات</CardTitle>
              </CardHeader>
              <CardContent>
                {paymentSegments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">لا توجد مدفوعات.</p>
                ) : (
                  <Donut segments={paymentSegments} />
                )}
                <p className="mt-3 text-[11px] text-muted-foreground">
                  «مؤكد» فقط يُحتسب إيراداً فعلياً.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>توزيع التقدم (النشطة)</CardTitle>
              </CardHeader>
              <CardContent>
                {progressItems.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">لا توجد مشاريع نشطة.</p>
                ) : (
                  <CountBars items={progressItems} colorFor={(_l, i) => seriesColor(i)} />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>المشاريع حسب التصنيف</CardTitle>
              </CardHeader>
              <CardContent>
                <CountBars
                  items={result.categoryDist.map((c) => ({ label: c.category, count: c.count }))}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>معالم المشاريع</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'الإجمالي', value: result.milestoneStats.total },
                    { label: 'مكتملة', value: result.milestoneStats.completed },
                    { label: 'معلّقة', value: result.milestoneStats.pending },
                    { label: 'متأخرة', value: result.milestoneStats.overdue },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg bg-surface p-3 text-center">
                      <p className="text-lg font-extrabold text-foreground">{s.value}</p>
                      <p className="text-[11px] font-bold text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </div>
                {result.milestoneStats.total > 0 && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${(result.milestoneStats.completed / result.milestoneStats.total) * 100}%`,
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  أبرز العملاء إيراداً
                </CardTitle>
              </CardHeader>
              <CardContent>
                {result.clientRows.filter((c) => c.revenueByCurrency.size > 0).length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    لا توجد إيرادات مؤكدة بعد.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {result.clientRows
                      .filter((c) => c.revenueByCurrency.size > 0)
                      .slice(0, 5)
                      .map((c) => (
                        <li key={c.clientId}>
                          <Link
                            href={`/clients/${c.clientId}`}
                            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
                          >
                            <span className="truncate text-sm font-bold text-foreground">
                              {c.name}
                            </span>
                            <span className="shrink-0 text-xs font-extrabold text-primary" dir="ltr">
                              {[...c.revenueByCurrency.entries()]
                                .map(([cur, minor]) => formatMoney(toMajor(minor), cur))
                                .join(' · ')}
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Revenue breakdowns */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>الإيراد حسب العميل</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {revenueCurrencies.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    لا توجد إيرادات مؤكدة في هذه الفترة.
                  </p>
                )}
                {revenueCurrencies.map((cur) => (
                  <div key={cur}>
                    <p className="mb-2 text-xs font-extrabold text-muted-foreground" dir="ltr">
                      {cur}
                    </p>
                    <MoneyBars items={moneyItemsFor(result.revenueByClient, cur)} currency={cur} />
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>الإيراد حسب المشروع</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {revenueCurrencies.map((cur) => (
                  <div key={cur}>
                    <p className="mb-2 text-xs font-extrabold text-muted-foreground" dir="ltr">
                      {cur}
                    </p>
                    <ul className="space-y-1.5">
                      {moneyItemsFor(result.revenueByProject, cur)
                        .slice(0, 6)
                        .map((item) => (
                          <li key={item.id}>
                            <Link
                              href={`/projects/${item.id}?tab=finance`}
                              className="flex items-center justify-between gap-2 text-xs hover:text-primary"
                            >
                              <span className="truncate font-bold text-foreground">{item.name}</span>
                              <span className="shrink-0 font-extrabold" dir="ltr">
                                {formatMoney(item.amount, cur)}
                              </span>
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>الإيراد حسب التصنيف</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {revenueCurrencies.map((cur) => (
                  <div key={cur}>
                    <p className="mb-2 text-xs font-extrabold text-muted-foreground" dir="ltr">
                      {cur}
                    </p>
                    <MoneyBars items={moneyItemsFor(result.revenueByCategory, cur)} currency={cur} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Client analytics table */}
          <Card>
            <CardHeader>
              <CardTitle>أداء العملاء</CardTitle>
            </CardHeader>
            <CardContent>
              {result.clientRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">لا يوجد عملاء بعد.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th className="py-2 pe-3 text-start font-bold">العميل</th>
                        <th className="py-2 pe-3 text-start font-bold">المشاريع</th>
                        <th className="py-2 pe-3 text-start font-bold">مكتملة</th>
                        <th className="py-2 pe-3 text-start font-bold">نشطة</th>
                        <th className="py-2 pe-3 text-start font-bold">المستلم (الفترة)</th>
                        <th className="py-2 text-start font-bold">مستحق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {result.clientRows.map((c) => (
                        <tr key={c.clientId}>
                          <td className="py-2.5 pe-3">
                            <Link
                              href={`/clients/${c.clientId}`}
                              className="font-bold text-foreground hover:text-primary"
                            >
                              {c.name}
                            </Link>
                          </td>
                          <td className="py-2.5 pe-3">{c.totalProjects}</td>
                          <td className="py-2.5 pe-3">{c.completedProjects}</td>
                          <td className="py-2.5 pe-3">{c.activeProjects}</td>
                          <td className="py-2.5 pe-3 font-extrabold text-primary" dir="ltr">
                            {c.revenueByCurrency.size === 0
                              ? '—'
                              : [...c.revenueByCurrency.entries()]
                                  .map(([cur, minor]) => formatMoney(toMajor(minor), cur))
                                  .join(' · ')}
                          </td>
                          <td className="py-2.5 font-extrabold" dir="ltr">
                            {c.outstandingByCurrency.size === 0
                              ? '—'
                              : [...c.outstandingByCurrency.entries()]
                                  .map(([cur, minor]) => formatMoney(toMajor(minor), cur))
                                  .join(' · ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 text-[11px] text-muted-foreground">
                «المستلم» = مدفوعات مؤكدة فقط · «مستحق» = سعر متفق عليه ناقص المدفوعات المؤكدة —
                قيمتان مختلفتان ولا تُدمجان.
              </p>
            </CardContent>
          </Card>
        </>
      )}

      <p className="text-center text-[11px] text-muted-foreground">
        <XCircle className="me-1 inline size-3" />
        كل الأرقام محسوبة لحظياً من IndexedDB — لا بيانات وهمية، والعملات تُعرض منفصلة دائماً.
      </p>
    </div>
  )
}
