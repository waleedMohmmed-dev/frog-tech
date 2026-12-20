import type {
  Client,
  Milestone,
  Payment,
  Project,
  ProjectStatus,
  TimelineEvent,
} from '@/lib/types'
import { isConfirmedPayment, toMinor, toMajor } from '@/lib/finance'
import { PROJECT_CATEGORIES, PROJECT_STATUS_LABELS } from '@/lib/types'

// ---------- Date ranges ----------

export type PeriodPreset =
  | 'today'
  | '7d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'all'
  | 'custom'

export interface DateRange {
  from?: string // ISO date yyyy-mm-dd (inclusive)
  to?: string
  label: string
}

function isoDay(d: Date): string {
  // Local date parts — toISOString() is UTC and shifts the day for +offset zones.
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function resolvePeriod(
  preset: PeriodPreset,
  customFrom?: string,
  customTo?: string,
): DateRange {
  const now = new Date()
  const today = startOfDay(now)
  switch (preset) {
    case 'today':
      return { from: isoDay(today), to: isoDay(today), label: 'اليوم' }
    case '7d':
      return {
        from: isoDay(new Date(today.getTime() - 6 * 86400000)),
        to: isoDay(today),
        label: 'آخر 7 أيام',
      }
    case '30d':
      return {
        from: isoDay(new Date(today.getTime() - 29 * 86400000)),
        to: isoDay(today),
        label: 'آخر 30 يوم',
      }
    case 'this_month':
      return {
        from: isoDay(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: isoDay(today),
        label: 'هذا الشهر',
      }
    case 'last_month': {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const last = new Date(today.getFullYear(), today.getMonth(), 0)
      return { from: isoDay(first), to: isoDay(last), label: 'الشهر الماضي' }
    }
    case 'this_year':
      return {
        from: isoDay(new Date(today.getFullYear(), 0, 1)),
        to: isoDay(today),
        label: 'هذا العام',
      }
    case 'custom':
      return {
        from: customFrom || undefined,
        to: customTo || undefined,
        label: 'نطاق مخصص',
      }
    case 'all':
    default:
      return { label: 'كل الفترات' }
  }
}

export function dateInRange(iso: string | undefined, range: DateRange): boolean {
  if (!iso) return false
  const day = iso.slice(0, 10)
  if (range.from && day < range.from) return false
  if (range.to && day > range.to) return false
  return true
}

// ---------- Types ----------

export interface AnalyticsFilters {
  range: DateRange
  status?: ProjectStatus | ''
  category?: string
  clientId?: string
  currency?: string // '' = all currencies (kept separate everywhere)
}

export interface NamedAmount {
  id: string
  name: string
  /** minor units per currency */
  byCurrency: Map<string, number>
}

export interface ClientAnalyticsRow {
  clientId: string
  name: string
  totalProjects: number
  completedProjects: number
  activeProjects: number
  revenueByCurrency: Map<string, number>
  outstandingByCurrency: Map<string, number>
}

export interface AnalyticsResult {
  kpis: {
    totalProjects: number
    activeProjects: number
    completedProjects: number
    onHoldProjects: number
    cancelledProjects: number
    completionRate: number | null
    revenueAllTimeByCurrency: Map<string, number>
    revenueInPeriodByCurrency: Map<string, number>
    outstandingByCurrency: Map<string, number>
    avgProjectValueByCurrency: Map<string, number>
    avgCompletionDays: number | null
    pendingCount: number
    cancelledCount: number
    confirmedCount: number
  }
  revenueTrend: { key: string; label: string; byCurrency: Map<string, number> }[]
  projectsTrend: { key: string; label: string; created: number; completed: number }[]
  statusDist: { status: ProjectStatus; count: number }[]
  categoryDist: { category: string; count: number }[]
  progressDist: { label: string; count: number }[]
  paymentStatusDist: { confirmed: number; pending: number; cancelled: number }
  revenueByProject: NamedAmount[]
  revenueByClient: NamedAmount[]
  revenueByCategory: NamedAmount[]
  clientRows: ClientAnalyticsRow[]
  milestoneStats: { total: number; completed: number; pending: number; overdue: number }
  currencyList: string[]
}

// ---------- Helpers ----------

function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('ar', { month: 'short' }).format(new Date(y, m - 1, 1))
}

function bump(map: Map<string, number>, currency: string, minor: number) {
  map.set(currency, (map.get(currency) ?? 0) + minor)
}

function projectCompletionDate(
  project: Project,
  completionEvents: Map<string, string>,
): string | undefined {
  const ev = completionEvents.get(project.id)
  if (ev) return ev.slice(0, 10)
  if (project.status === 'completed') return project.updatedAt?.slice(0, 10)
  return undefined
}

// ---------- Main computation ----------

export function computeAnalytics(
  projects: Project[],
  clients: Client[],
  payments: Payment[],
  milestones: Milestone[],
  timelineEvents: TimelineEvent[],
  filters: AnalyticsFilters,
): AnalyticsResult {
  const { range } = filters

  // Project completion events (first per project wins — earliest completion).
  const completionEvents = new Map<string, string>()
  for (const e of timelineEvents) {
    if (e.type === 'project_completed') {
      const prev = completionEvents.get(e.projectId)
      if (!prev || e.eventDate < prev) completionEvents.set(e.projectId, e.eventDate)
    }
  }

  // ---- Entity filters apply to project-scoped views ----
  const filteredProjects = projects.filter((p) => {
    if (filters.status && p.status !== filters.status) return false
    if (filters.category && (p.category ?? '') !== filters.category) return false
    if (filters.clientId && p.clientId !== filters.clientId) return false
    if (filters.currency && (p.currency ?? 'EGP') !== filters.currency) return false
    return true
  })
  const projectIds = new Set(filteredProjects.map((p) => p.id))
  const filteredPayments = payments.filter((p) => projectIds.has(p.projectId))
  const confirmedPayments = filteredPayments.filter(isConfirmedPayment)

  // ---- KPIs ----
  const totalProjects = filteredProjects.length
  const activeProjects = filteredProjects.filter((p) => p.status === 'in_progress').length
  const completedProjects = filteredProjects.filter((p) => p.status === 'completed').length
  const onHoldProjects = filteredProjects.filter((p) => p.status === 'on_hold').length
  const cancelledProjects = filteredProjects.filter((p) => p.status === 'cancelled').length
  const completionRate =
    totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : null

  const revenueAllTimeByCurrency = new Map<string, number>()
  const revenueInPeriodByCurrency = new Map<string, number>()
  let confirmedCount = 0
  let pendingCount = 0
  let cancelledCount = 0
  for (const p of confirmedPayments) {
    confirmedCount++
    bump(revenueAllTimeByCurrency, p.currency, toMinor(p.amount))
    if (dateInRange(p.date, range)) {
      bump(revenueInPeriodByCurrency, p.currency, toMinor(p.amount))
    }
  }
  for (const p of filteredPayments) {
    if (p.status === 'pending') pendingCount++
    else if (p.status === 'cancelled') cancelledCount++
  }

  // Outstanding: confirmed payments up to range end count toward balance.
  const outstandingByCurrency = new Map<string, number>()
  const avgValueSums = new Map<string, { sum: number; count: number }>()
  let completionDaysSum = 0
  let completionDaysCount = 0
  for (const p of filteredProjects) {
    const currency = p.currency ?? 'EGP'
    const pPays = filteredPayments.filter(
      (x) =>
        x.projectId === p.id &&
        isConfirmedPayment(x) &&
        (!range.to || x.date.slice(0, 10) <= range.to),
    )
    const paidMinor = pPays
      .filter((x) => x.currency === currency)
      .reduce((a, x) => a + toMinor(x.amount), 0)
    if (typeof p.price === 'number' && p.price >= 0) {
      const out = Math.max(0, toMinor(p.price) - paidMinor)
      bump(outstandingByCurrency, currency, out)
      const agg = avgValueSums.get(currency) ?? { sum: 0, count: 0 }
      agg.sum += toMinor(p.price)
      agg.count++
      avgValueSums.set(currency, agg)
    }
    const doneDate = projectCompletionDate(p, completionEvents)
    if (p.status === 'completed' && doneDate && p.startDate) {
      const days =
        (new Date(doneDate).getTime() - new Date(p.startDate).getTime()) / 86400000
      if (days >= 0) {
        completionDaysSum += days
        completionDaysCount++
      }
    }
  }
  const avgProjectValueByCurrency = new Map<string, number>()
  for (const [cur, agg] of avgValueSums) {
    avgProjectValueByCurrency.set(cur, Math.round(agg.sum / agg.count))
  }
  const avgCompletionDays =
    completionDaysCount > 0 ? Math.round(completionDaysSum / completionDaysCount) : null

  // ---- Time series (monthly buckets covering the range) ----
  const monthBuckets: string[] = []
  {
    const start = range.from
      ? new Date(range.from + 'T00:00:00')
      : projects.length
        ? new Date(
            projects.reduce((a, p) => (p.createdAt < a ? p.createdAt : a), projects[0].createdAt),
          )
        : new Date()
    const end = range.to ? new Date(range.to + 'T00:00:00') : new Date()
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    const last = new Date(end.getFullYear(), end.getMonth(), 1)
    let guard = 0
    while (cursor <= last && guard++ < 240) {
      monthBuckets.push(
        `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`,
      )
      cursor.setMonth(cursor.getMonth() + 1)
    }
    if (monthBuckets.length === 0) monthBuckets.push(monthKey(new Date().toISOString()))
  }

  const revenueTrend = monthBuckets.map((key) => {
    const byCurrency = new Map<string, number>()
    for (const p of confirmedPayments) {
      if (monthKey(p.date) === key && dateInRange(p.date, range)) {
        bump(byCurrency, p.currency, toMinor(p.amount))
      }
    }
    return { key, label: monthLabel(key), byCurrency }
  })

  const projectsTrend = monthBuckets.map((key) => {
    let created = 0
    let completed = 0
    for (const p of filteredProjects) {
      if (monthKey(p.createdAt) === key && dateInRange(p.createdAt, range)) created++
      const done = projectCompletionDate(p, completionEvents)
      if (done && monthKey(done) === key && dateInRange(done, range)) completed++
    }
    return { key, label: monthLabel(key), created, completed }
  })

  // ---- Distributions ----
  const statusDist = (Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map(
    (status) => ({
      status,
      count: filteredProjects.filter((p) => p.status === status).length,
    }),
  )

  const categoryCounts = new Map<string, number>()
  for (const p of filteredProjects) {
    const cat = p.category || 'بدون تصنيف'
    categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1)
  }
  const knownCats = PROJECT_CATEGORIES as readonly string[]
  const categoryDist = [...categoryCounts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => {
      const ai = knownCats.indexOf(a.category)
      const bi = knownCats.indexOf(b.category)
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
      return b.count - a.count
    })

  const progressDist = [
    { label: '0%', count: 0 },
    { label: '1–25%', count: 0 },
    { label: '26–50%', count: 0 },
    { label: '51–75%', count: 0 },
    { label: '76–99%', count: 0 },
    { label: '100%', count: 0 },
  ]
  for (const p of filteredProjects) {
    if (p.status === 'completed' || p.status === 'cancelled') continue
    const v = p.progress ?? 0
    const idx = v === 0 ? 0 : v <= 25 ? 1 : v <= 50 ? 2 : v <= 75 ? 3 : v <= 99 ? 4 : 5
    progressDist[idx].count++
  }

  // ---- Revenue breakdowns (confirmed only, in range) ----
  const inPeriodConfirmed = confirmedPayments.filter((p) => dateInRange(p.date, range))

  function aggregateRevenue(getKey: (p: Payment) => { id: string; name: string }) {
    const map = new Map<string, NamedAmount>()
    for (const pay of inPeriodConfirmed) {
      const { id, name } = getKey(pay)
      const entry = map.get(id) ?? { id, name, byCurrency: new Map<string, number>() }
      bump(entry.byCurrency, pay.currency, toMinor(pay.amount))
      map.set(id, entry)
    }
    return [...map.values()].sort((a, b) => {
      const av = Math.max(...[...a.byCurrency.values()], 0)
      const bv = Math.max(...[...b.byCurrency.values()], 0)
      return bv - av
    })
  }

  const projectName = new Map(projects.map((p) => [p.id, p.name]))
  const clientName = new Map(clients.map((c) => [c.id, c.name]))
  const categoryOfProject = new Map(filteredProjects.map((p) => [p.id, p.category || 'بدون تصنيف']))

  const revenueByProject = aggregateRevenue((p) => ({
    id: p.projectId,
    name: projectName.get(p.projectId) ?? 'مشروع محذوف',
  }))
  const revenueByClient = aggregateRevenue((p) => {
    const proj = projects.find((x) => x.id === p.projectId)
    const cid = p.clientId ?? proj?.clientId
    return { id: cid ?? 'none', name: cid ? (clientName.get(cid) ?? 'عميل') : 'بدون عميل' }
  })
  const revenueByCategory = aggregateRevenue((p) => ({
    id: categoryOfProject.get(p.projectId) ?? 'بدون تصنيف',
    name: categoryOfProject.get(p.projectId) ?? 'بدون تصنيف',
  }))

  // ---- Client analytics ----
  const clientRows: ClientAnalyticsRow[] = clients.map((c) => {
    const cProjects = filteredProjects.filter((p) => p.clientId === c.id)
    const revenueByCurrency = new Map<string, number>()
    const outstandingByCurrency = new Map<string, number>()
    for (const pay of confirmedPayments) {
      if (pay.clientId === c.id || cProjects.some((p) => p.id === pay.projectId)) {
        if (dateInRange(pay.date, range)) {
          bump(revenueByCurrency, pay.currency, toMinor(pay.amount))
        }
      }
    }
    for (const p of cProjects) {
      const currency = p.currency ?? 'EGP'
      const pPays = filteredPayments.filter(
        (x) =>
          x.projectId === p.id &&
          isConfirmedPayment(x) &&
          x.currency === currency &&
          (!range.to || x.date.slice(0, 10) <= range.to),
      )
      const paidMinor = pPays.reduce((a, x) => a + toMinor(x.amount), 0)
      if (typeof p.price === 'number' && p.price >= 0) {
        bump(outstandingByCurrency, currency, Math.max(0, toMinor(p.price) - paidMinor))
      }
    }
    return {
      clientId: c.id,
      name: c.name,
      totalProjects: cProjects.length,
      completedProjects: cProjects.filter((p) => p.status === 'completed').length,
      activeProjects: cProjects.filter((p) => p.status === 'in_progress').length,
      revenueByCurrency,
      outstandingByCurrency,
    }
  })
  clientRows.sort(
    (a, b) =>
      Math.max(...[...b.revenueByCurrency.values()], 0) -
      Math.max(...[...a.revenueByCurrency.values()], 0),
  )

  // ---- Milestones ----
  const projectMilestones = milestones.filter((m) => projectIds.has(m.projectId))
  const today = isoDay(new Date())
  const milestoneStats = {
    total: projectMilestones.length,
    completed: projectMilestones.filter((m) => m.status === 'completed').length,
    pending: projectMilestones.filter((m) => m.status === 'pending').length,
    overdue: projectMilestones.filter(
      (m) => m.status === 'pending' && m.dueDate && m.dueDate.slice(0, 10) < today,
    ).length,
  }

  const currencySet = new Set<string>()
  for (const m of [
    revenueAllTimeByCurrency,
    revenueInPeriodByCurrency,
    outstandingByCurrency,
    avgProjectValueByCurrency,
  ]) {
    for (const k of m.keys()) currencySet.add(k)
  }
  for (const p of payments) currencySet.add(p.currency)

  return {
    kpis: {
      totalProjects,
      activeProjects,
      completedProjects,
      onHoldProjects,
      cancelledProjects,
      completionRate,
      revenueAllTimeByCurrency,
      revenueInPeriodByCurrency,
      outstandingByCurrency,
      avgProjectValueByCurrency,
      avgCompletionDays,
      pendingCount,
      cancelledCount,
      confirmedCount,
    },
    revenueTrend,
    projectsTrend,
    statusDist,
    categoryDist,
    progressDist,
    paymentStatusDist: {
      confirmed: confirmedCount,
      pending: pendingCount,
      cancelled: cancelledCount,
    },
    revenueByProject,
    revenueByClient,
    revenueByCategory,
    clientRows,
    milestoneStats,
    currencyList: [...currencySet].sort(),
  }
}

export { toMajor, PROJECT_STATUS_LABELS }
