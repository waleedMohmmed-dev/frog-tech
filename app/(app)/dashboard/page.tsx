'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  FolderKanban,
  Loader2,
  Plus,
  Users,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  useActivities,
  useAllMilestones,
  useClients,
  usePayments,
  useProjects,
} from '@/hooks/use-data'
import { formatDate, formatDateTime, formatMoney } from '@/lib/utils'
import { computeFinanceFor, toMajor, toMinor } from '@/lib/finance'
import { PROJECT_STATUS_LABELS, type ProjectStatus } from '@/lib/types'

const STATUS_BADGE: Record<ProjectStatus, 'primary' | 'success' | 'warning' | 'danger'> = {
  in_progress: 'primary',
  completed: 'success',
  on_hold: 'warning',
  cancelled: 'danger',
}

export default function DashboardPage() {
  const { data: projects, isLoading: projectsLoading } = useProjects()
  const { data: clients, isLoading: clientsLoading } = useClients()
  const { data: activities, isLoading: activitiesLoading } = useActivities(8)
  const { data: milestones } = useAllMilestones()
  const { data: payments } = usePayments()

  const loading = projectsLoading || clientsLoading
  const totalProjects = projects?.length ?? 0
  const completed = projects?.filter((p) => p.status === 'completed').length ?? 0
  const inProgress = projects?.filter((p) => p.status === 'in_progress').length ?? 0
  const totalClients = clients?.length ?? 0
  const recentProjects = [...(projects ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  const today = new Date().toISOString().slice(0, 10)
  const projectNameById = new Map((projects ?? []).map((p) => [p.id, p.name]))
  const pendingMilestones = (milestones ?? [])
    .filter((m) => m.status === 'pending')
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
  const overdueMilestones = pendingMilestones.filter(
    (m) => m.dueDate && m.dueDate.slice(0, 10) < today,
  )
  const upcomingMilestones = pendingMilestones
    .filter((m) => !m.dueDate || m.dueDate.slice(0, 10) >= today)
    .slice(0, 5)

  // Financial summary — per currency, confirmed payments only.
  const financeTotals = (() => {
    const received = new Map<string, number>()
    const outstanding = new Map<string, number>()
    const allPayments = payments ?? []
    for (const p of projects ?? []) {
      const pPays = allPayments.filter((x) => x.projectId === p.id)
      const fin = computeFinanceFor(p.price, p.currency ?? 'EGP', pPays)
      if (fin.hasAgreement) {
        received.set(fin.currency, (received.get(fin.currency) ?? 0) + fin.paidMinor)
        const out = Math.max(0, toMinor(fin.price!) - fin.paidMinor)
        outstanding.set(fin.currency, (outstanding.get(fin.currency) ?? 0) + out)
      } else {
        for (const pay of pPays) {
          if (pay.status !== 'confirmed') continue
          received.set(pay.currency, (received.get(pay.currency) ?? 0) + toMinor(pay.amount))
        }
      }
    }
    return { received, outstanding }
  })()

  const stats = [
    { label: 'إجمالي المشاريع', value: totalProjects, icon: FolderKanban },
    { label: 'مشاريع مكتملة', value: completed, icon: CheckCircle2 },
    { label: 'قيد التنفيذ', value: inProgress, icon: FolderKanban },
    { label: 'إجمالي العملاء', value: totalClients, icon: Users },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">لوحة التحكم</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            نظرة عامة على أعمالك — جميع الأرقام محسوبة من بياناتك المحلية.
          </p>
        </div>
        <Link href="/projects/new">
          <Button>
            <Plus className="size-4" />
            مشروع جديد
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> جارٍ تحميل البيانات…
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stats.map(({ label, value, icon: Icon }) => (
              <Card key={label}>
                <CardContent className="flex items-center gap-4 p-5">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon aria-hidden="true" className="size-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-foreground">{value}</p>
                    <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>أحدث المشاريع</CardTitle>
                <Link href="/projects">
                  <Button variant="ghost" size="sm">
                    عرض الكل
                    <ArrowLeft className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {recentProjects.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-8 text-center">
                    <FolderKanban className="mx-auto mb-3 size-10 text-muted-foreground/50" />
                    <p className="text-sm font-bold text-foreground">لا توجد مشاريع بعد</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      أضف أول مشروع لبدء تنظيم أعمالك.
                    </p>
                    <Link href="/projects">
                      <Button className="mt-4" size="sm">
                        إضافة مشروع
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {recentProjects.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <Link
                            href={`/projects/${p.id}`}
                            className="block truncate text-sm font-bold text-foreground hover:text-primary"
                          >
                            {p.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            أُضيف في {formatDateTime(p.createdAt)}
                          </p>
                        </div>
                        <Badge variant={STATUS_BADGE[p.status]}>
                          {PROJECT_STATUS_LABELS[p.status]}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>النشاط الأخير</CardTitle>
              </CardHeader>
              <CardContent>
                {activitiesLoading ? (
                  <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
                ) : !activities || activities.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-8 text-center">
                    <p className="text-sm font-bold text-foreground">لا يوجد نشاط بعد</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      ستظهر هنا إجراءاتك على المشاريع والعملاء.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {activities.map((a) => (
                      <li key={a.id} className="flex gap-3">
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                        <div className="min-w-0">
                          <p className="text-sm text-foreground">{a.message}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(a.createdAt)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="sm:col-span-2 xl:col-span-1">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="size-4 text-primary" />
                  الملخص المالي
                </CardTitle>
                <Link href="/finances">
                  <Button variant="ghost" size="sm">
                    التفاصيل
                    <ArrowLeft className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground">المستلم</p>
                  {financeTotals.received.size === 0 ? (
                    <p className="text-sm font-bold text-muted-foreground">—</p>
                  ) : (
                    [...financeTotals.received.entries()].map(([cur, minor]) => (
                      <p key={cur} className="text-sm font-extrabold text-primary" dir="ltr">
                        {formatMoney(toMajor(minor), cur)}
                      </p>
                    ))
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground">مستحق</p>
                  {financeTotals.outstanding.size === 0 ? (
                    <p className="text-sm font-bold text-muted-foreground">—</p>
                  ) : (
                    [...financeTotals.outstanding.entries()].map(([cur, minor]) => (
                      <p key={cur} className="text-sm font-extrabold text-foreground" dir="ltr">
                        {formatMoney(toMajor(minor), cur)}
                      </p>
                    ))
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  تُحتسب الدفعات المؤكدة فقط — تُفصَّل حسب العملة.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>إجراءات سريعة</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Link href="/projects">
                  <Button>إدارة المشاريع</Button>
                </Link>
                <Link href="/clients">
                  <Button variant="outline">إدارة العملاء</Button>
                </Link>
                <Link href="/finances">
                  <Button variant="outline">المالية</Button>
                </Link>
                <Link href="/settings">
                  <Button variant="outline">النسخ الاحتياطي</Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>أحدث العملاء</CardTitle>
                <Link href="/clients">
                  <Button variant="ghost" size="sm">
                    عرض الكل
                    <ArrowLeft className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {clients && clients.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {[...clients]
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, 5)
                      .map((c) => (
                        <li key={c.id}>
                          <Link
                            href={`/clients/${c.id}`}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Users className="size-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-foreground">{c.name}</p>
                                {c.companyName && (
                                  <p className="truncate text-xs text-muted-foreground">
                                    {c.companyName}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {formatDateTime(c.createdAt)}
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center">
                    <Users className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                    <p className="text-sm font-bold text-foreground">لا يوجد عملاء بعد</p>
                    <Link href="/clients/new" className="mt-2 inline-block">
                      <Button variant="outline" size="sm">
                        إضافة عميل
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  المعالم القادمة
                  {overdueMilestones.length > 0 && (
                    <Badge variant="danger">{overdueMilestones.length} متأخر</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {overdueMilestones.length > 0 && (
                  <div className="mb-3 rounded-lg bg-red-50 p-3">
                    <p className="mb-2 text-xs font-extrabold text-danger">معالم متأخرة</p>
                    <ul className="space-y-1.5">
                      {overdueMilestones.slice(0, 3).map((m) => (
                        <li key={m.id}>
                          <Link
                            href={`/projects/${m.projectId}?tab=milestones`}
                            className="block truncate text-xs font-bold text-foreground hover:text-primary"
                          >
                            {m.title}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {projectNameById.get(m.projectId) ?? 'مشروع'} · استحقاق{' '}
                            {formatDate(m.dueDate)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {upcomingMilestones.length === 0 && overdueMilestones.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center">
                    <Flag className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                    <p className="text-sm font-bold text-foreground">لا توجد معالم قادمة</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      أضف معالم من صفحة تفاصيل أي مشروع.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {upcomingMilestones.map((m) => (
                      <li key={m.id}>
                        <Link
                          href={`/projects/${m.projectId}?tab=milestones`}
                          className="block"
                        >
                          <p className="truncate text-sm font-bold text-foreground hover:text-primary">
                            {m.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {projectNameById.get(m.projectId) ?? 'مشروع'}
                            {m.dueDate ? ` · ${formatDate(m.dueDate)}` : ' · بدون موعد'}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
