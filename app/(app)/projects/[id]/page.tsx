import { ProjectWorkspace } from '@/components/projects/project-workspace'

export const metadata = { title: 'تفاصيل المشروع' }

export default async function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ProjectWorkspace id={id} />
}
