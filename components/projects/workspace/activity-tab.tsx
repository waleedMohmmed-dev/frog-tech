'use client'

import { Activity as ActivityIcon, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { useProjectActivities } from '@/hooks/use-data'
import { formatDateTime } from '@/lib/utils'
import type { Activity } from '@/lib/types'

const TYPE_LABELS: Record<string, string> = {
  project_created: 'إنشاء',
  project_status: 'حالة',
  client_changed: 'عميل',
  progress_updated: 'تقدم',
  timeline_event: 'حدث',
  milestone_created: 'معلم',
  milestone_completed: 'معلم مكتمل',
  milestone_reopened: 'معلم معاد',
  note_added: 'ملاحظة',
  payment_added: 'دفعة',
  payment_updated: 'دفعة',
  payment_deleted: 'دفعة',
  project_deleted: 'حذف',
}

export function ActivityTab({ projectId }: { projectId: string }) {
  const { data: activities, isLoading } = useProjectActivities(projectId)
  const list = activities ?? []

  return (
    <Card>
      <CardContent className="p-6">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <ActivityIcon className="mb-3 size-10 text-muted-foreground/40" />
            <p className="font-bold text-foreground">لا يوجد سجل نشاط</p>
            <p className="mt-1 text-sm text-muted-foreground">
              ستظهر هنا التغييرات والإجراءات على هذا المشروع.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {list.map((a: Activity) => (
              <li key={a.id} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-foreground">{a.message}</p>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {TYPE_LABELS[a.type] ?? a.type}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(a.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
