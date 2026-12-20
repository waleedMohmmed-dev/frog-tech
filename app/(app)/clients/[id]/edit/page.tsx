import { EditClientLoader } from '@/components/clients/edit-client-loader'

export const metadata = { title: 'تعديل العميل' }

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">تعديل العميل</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          عدّل بيانات العميل — لن تتأثر بيانات مشاريعه.
        </p>
      </div>
      <EditClientLoader id={id} />
    </div>
  )
}
