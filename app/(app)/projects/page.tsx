import Link from 'next/link'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProjectsManager } from '@/components/projects/projects-manager'
import { ProjectCount } from '@/components/projects/project-count'

export const metadata = { title: 'المشاريع' }

export default function ProjectsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">المشاريع</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            إدارة جميع مشاريعك ومواقع العملاء.
            <ProjectCount />
          </p>
        </div>
        <Link href="/projects/new">
          <Button>
            <Plus className="size-4" />
            إضافة مشروع
          </Button>
        </Link>
      </div>
      <ProjectsManager />
    </div>
  )
}
