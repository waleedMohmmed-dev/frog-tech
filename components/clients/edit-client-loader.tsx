'use client'

import { Loader2 } from 'lucide-react'
import useSWR from 'swr'
import { getOne } from '@/lib/db'
import { ClientForm } from '@/components/clients/client-form'
import type { Client } from '@/lib/types'

export function EditClientLoader({ id }: { id: string }) {
  const { data: client, isLoading } = useSWR<Client | null>(
    `client:${id}`,
    async () => (await getOne<Client>('clients', id)) ?? null,
  )

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل العميل…
      </div>
    )
  }
  if (!client) {
    return (
      <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        العميل غير موجود — ربما تم حذفه.
      </p>
    )
  }
  return <ClientForm client={client} />
}
