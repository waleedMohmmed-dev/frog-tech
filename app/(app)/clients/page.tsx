import Link from 'next/link'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ClientsManager } from '@/components/clients/clients-manager'
import { ClientCount } from '@/components/clients/client-count'

export const metadata = { title: 'العملاء' }

export default function ClientsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">عملاء في الانتظار</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            عملاء محتملون — الاسم والبراند والتليفون فقط.
            <ClientCount />
          </p>
        </div>
        <Link href="/clients/new">
          <Button>
            <Plus className="size-4" />
            إضافة عميل
          </Button>
        </Link>
      </div>
      <ClientsManager />
    </div>
  )
}
