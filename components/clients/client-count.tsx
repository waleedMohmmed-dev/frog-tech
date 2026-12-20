'use client'

import { useClients } from '@/hooks/use-data'

export function ClientCount() {
  const { data } = useClients()
  if (data === undefined) return null
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
      {data.length} عميل
    </span>
  )
}
