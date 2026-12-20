import { ClientForm } from '@/components/clients/client-form'

export const metadata = { title: 'عميل جديد' }

export default function NewClientPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">عميل جديد</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          اسم العميل واسم البراند ورقم التليفون — الباقي اختياري.
        </p>
      </div>
      <ClientForm />
    </div>
  )
}
