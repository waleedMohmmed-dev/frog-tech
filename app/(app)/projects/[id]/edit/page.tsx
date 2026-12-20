import { EditProjectLoader } from '@/components/projects/edit-project-loader'

export const metadata = { title: 'تعديل المشروع' }

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">تعديل المشروع</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          عدّل بيانات المشروع — لن تتأثر البيانات الأخرى.
        </p>
      </div>
      <EditProjectLoader id={id} />
    </div>
  )
}
