import { ClientDetails } from '@/components/clients/client-details'

export const metadata = { title: 'تفاصيل العميل' }

export default async function ClientDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ClientDetails id={id} />
}
