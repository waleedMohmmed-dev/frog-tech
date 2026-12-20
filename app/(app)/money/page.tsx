import { MoneyManager } from '@/components/money/money-manager'

export const metadata = { title: 'المال' }

export default function MoneyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">المال</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          أسعار المشاريع مقابل الفلوس المستلمة فعلاً — بلا تعقيد.
        </p>
      </div>
      <MoneyManager />
    </div>
  )
}
