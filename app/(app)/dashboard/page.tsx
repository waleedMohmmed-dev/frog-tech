'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  FolderKanban,
  Loader2,
  PauseCircle,
  Plus,
  Users,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectImage } from '@/components/projects/project-image'
import { useClients, useProjects } from '@/hooks/use-data'
import { projectClientName } from '@/lib/repo'
import { formatDate } from '@/lib/utils'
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

  const loading = projectsLoading || clientsLoading
  const totalProjects = projects?.length ?? 0
  const inProgress = projects?.filter((p) => p.status === 'in_progress').length ?? 0
  const completed = projects?.filter((p) => p.status === 'completed').length ?? 0
  const onHold = projects?.filter((p) => p.status === 'on_hold').length ?? 0
  const recentProjects = [...(projects ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)

  const stats = [
    { label: 'إجمالي المشاريع', value: totalProjects, icon: FolderKanban },
    { label: 'قيد التنفيذ', value: inProgress, icon: FolderKanban },
    { label: 'مكتملة', value: completed, icon: CheckCircle2 },
    { label: 'معلّقة', value: onHold, icon: PauseCircle },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">لوحة التحكم</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            نظرة سريعة على مشاريعك وعملائك.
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

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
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
                    <Link href="/projects/new">
                      <Button className="mt-4" size="sm">
                        إضافة مشروع
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {recentProjects.map((p) => {
                      const clientName = projectClientName(p, clients ?? [])
                      return (
                        <li key={p.id}>
                          <Link
                            href={`/projects/${p.id}`}
                            className="flex items-center gap-3 py-3"
                          >
                            <ProjectImage
                              imageId={p.imageId}
                              previewImageUrl={p.previewImageUrl}
                              alt={p.name}
                              className="size-11 shrink-0 rounded-lg"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-foreground">
                                {p.name}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {clientName !== '—' ? clientName : 'بدون عميل'} · أُضيف{' '}
                                {formatDate(p.createdAt)}
                              </p>
                            </div>
                            <Badge variant={STATUS_BADGE[p.status]} className="shrink-0">
                              {PROJECT_STATUS_LABELS[p.status]}
                            </Badge>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  إجراءات سريعة
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/projects/new" className="block">
                  <Button className="w-full justify-start">
                    <Plus className="size-4" />
                    إضافة مشروع
                  </Button>
                </Link>
                <Link href="/clients/new" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Plus className="size-4" />
                    إضافة عميل
                  </Button>
                </Link>
                <Link href="/clients" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Users className="size-4" />
                    عملاء في الانتظار ({clients?.length ?? 0})
                  </Button>
                </Link>
                <Link href="/money" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <Wallet className="size-4" />
                    المال
                  </Button>
                </Link>
                <Link href="/settings" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    النسخ الاحتياطي
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
