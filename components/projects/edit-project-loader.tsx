'use client'

import { Loader2 } from 'lucide-react'
import { useProject } from '@/hooks/use-data'
import { ProjectForm } from '@/components/projects/project-form'

export function EditProjectLoader({ id }: { id: string }) {
  const { data: project, isLoading } = useProject(id)

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل المشروع…
      </div>
    )
  }
  if (!project) {
    return (
      <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        المشروع غير موجود — ربما تم حذفه.
      </p>
    )
  }
  return <ProjectForm project={project} />
}
