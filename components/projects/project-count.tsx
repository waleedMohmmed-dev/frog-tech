'use client'

import { useProjects } from '@/hooks/use-data'

export function ProjectCount() {
  const { data } = useProjects()
  if (data === undefined) return null
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
      {data.length} مشروع
    </span>
  )
}
