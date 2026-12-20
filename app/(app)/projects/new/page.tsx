import { ProjectForm } from '@/components/projects/project-form'

export const metadata = { title: 'مشروع جديد' }

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">مشروع جديد</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجّل تفاصيل المشروع — يمكنك إضافة صورة المعاينة يدوياً أو جلبها تلقائياً.
        </p>
      </div>
      <ProjectForm />
    </div>
  )
}
