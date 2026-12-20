'use client'

import Link from 'next/link'
import { Calendar, ExternalLink, Globe, User } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useClients } from '@/hooks/use-data'
import { projectClientName } from '@/lib/repo'
import { formatDate, formatDateTime, formatMoney } from '@/lib/utils'
import { urlHost } from '@/lib/images'
import type { Project } from '@/lib/types'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function OverviewTab({ project }: { project: Project }) {
  const { data: clients } = useClients()
  const clientName = projectClientName(project, clients ?? [])

  return (
    <Card>
      <CardHeader>
        <CardTitle>نظرة عامة على المشروع</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="العميل">
            {project.clientId ? (
              <Link
                href={`/clients/${project.clientId}`}
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
              >
                <User className="size-3.5" />
                {clientName !== '—' ? clientName : 'عميل'}
              </Link>
            ) : (
              clientName !== '—' ? clientName : 'بدون عميل'
            )}
          </Field>
          <Field label="رابط الموقع">
            {project.websiteUrl ? (
              <a
                href={project.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
                dir="ltr"
              >
                <Globe className="size-3.5" />
                {urlHost(project.websiteUrl)}
              </a>
            ) : (
              '—'
            )}
          </Field>
          <Field label="التصنيف">{project.category || '—'}</Field>
          <Field label="السعر المتفق عليه">
            {project.price != null ? formatMoney(project.price, project.currency ?? 'EGP') : '—'}
          </Field>
          <Field label="تاريخ البدء">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5 text-muted-foreground" />
              {formatDate(project.startDate)}
            </span>
          </Field>
          <Field label="الإنجاز المتوقع">{formatDate(project.completionDate)}</Field>
          <Field label="تاريخ الإضافة">{formatDate(project.createdAt)}</Field>
          <Field label="آخر تحديث">{formatDateTime(project.updatedAt)}</Field>
        </dl>

        {project.websiteUrl && (
          <a
            href={project.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            <ExternalLink className="size-4" />
            فتح الموقع المباشر
          </a>
        )}

        {project.description && (
          <div>
            <h3 className="mb-2 text-sm font-extrabold text-foreground">الوصف</h3>
            <p className="whitespace-pre-wrap rounded-lg bg-surface p-4 text-sm leading-relaxed text-foreground">
              {project.description}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
