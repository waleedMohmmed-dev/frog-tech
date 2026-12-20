'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Eye,
  FolderKanban,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useClients, useProjects, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import { ClientHasProjectsError, deleteClient } from '@/lib/repo'
import { formatDate } from '@/lib/utils'
import type { Client } from '@/lib/types'

type SortKey = 'newest' | 'oldest' | 'alphabetical' | 'most_projects' | 'recently_updated'

function ClientActions({
  client,
  projectCount,
  onDelete,
}: {
  client: Client
  projectCount: number
  onDelete: (client: Client, count: number) => void
}) {
  const btn =
    'inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
  return (
    <div className="flex items-center gap-1">
      <Link href={`/clients/${client.id}`} className={btn} title="عرض التفاصيل">
        <Eye className="size-4" />
      </Link>
      <Link href={`/clients/${client.id}/edit`} className={btn} title="تعديل">
        <Pencil className="size-4" />
      </Link>
      <a
        href={`mailto:${client.email}`}
        className={`${btn} ${client.email ? '' : 'pointer-events-none opacity-30'}`}
        title="إرسال بريد"
        onClick={(e) => !client.email && e.preventDefault()}
      >
        <Mail className="size-4" />
      </a>
      <a
        href={`tel:${client.phone}`}
        className={`${btn} ${client.phone ? '' : 'pointer-events-none opacity-30'}`}
        title="اتصال"
        onClick={(e) => !client.phone && e.preventDefault()}
      >
        <Phone className="size-4" />
      </a>
      <button
        type="button"
        className={`${btn} hover:bg-red-50 hover:text-danger`}
        title="حذف"
        onClick={() => onDelete(client, projectCount)}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  )
}

export function ClientsManager() {
  const { data: clients, isLoading } = useClients()
  const { data: projects } = useProjects()

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [deleteTarget, setDeleteTarget] = useState<{ client: Client; count: number } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const projectCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of projects ?? []) {
      if (p.clientId) map.set(p.clientId, (map.get(p.clientId) ?? 0) + 1)
    }
    return map
  }, [projects])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = [...(clients ?? [])]
    if (q) {
      list = list.filter((c) =>
        [c.name, c.companyName, c.email, c.phone].some((f) =>
          (f ?? '').toLowerCase().includes(q),
        ),
      )
    }
    list.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt)
        case 'alphabetical':
          return a.name.localeCompare(b.name, 'ar')
        case 'most_projects': {
          const d = (projectCounts.get(b.id) ?? 0) - (projectCounts.get(a.id) ?? 0)
          return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt)
        }
        case 'recently_updated':
          return b.updatedAt.localeCompare(a.updatedAt)
        default:
          return b.createdAt.localeCompare(a.createdAt)
      }
    })
    return list
  }, [clients, search, sort, projectCounts])

  const hasFilters = search.trim() !== ''

  async function performDelete(removeAssociations: boolean) {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteClient(deleteTarget.client.id, { removeAssociations })
      await revalidateAll()
      await revalidateProjects()
      toast.success('تم حذف العميل')
      setDeleteTarget(null)
    } catch (err) {
      toast.error('فشل حذف العميل', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setDeleting(false)
    }
  }

  function handleDelete(client: Client, count: number) {
    setDeleteTarget({ client, count })
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> جارٍ تحميل العملاء…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو الشركة أو البريد أو الهاتف…"
              className="ps-9"
            />
          </div>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="ترتيب">
            <option value="newest">الأحدث أولاً</option>
            <option value="oldest">الأقدم أولاً</option>
            <option value="alphabetical">أبجدي</option>
            <option value="most_projects">الأكثر مشاريع</option>
            <option value="recently_updated">آخر تحديث</option>
          </Select>
        </CardContent>
      </Card>

      {/* Results bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? `${filtered.length} من ${clients?.length ?? 0} عميل`
            : `${clients?.length ?? 0} عميل`}
        </p>
        <div className="flex items-center gap-2">
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
              <X className="size-4" />
              مسح البحث
            </Button>
          )}
          <div className="flex rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label="عرض شبكي"
              className={`rounded-md p-1.5 ${view === 'grid' ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-label="عرض قائمة"
              className={`rounded-md p-1.5 ${view === 'list' ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-12 text-center">
            <Users className="mb-4 size-12 text-muted-foreground/40" />
            {(clients?.length ?? 0) === 0 ? (
              <>
                <p className="font-bold text-foreground">لا يوجد عملاء بعد</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  أضف عملاءك لربطهم بمشاريعك.
                </p>
                <Link href="/clients/new" className="mt-4">
                  <Button size="sm">
                    <Plus className="size-4" />
                    إضافة عميل
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <p className="font-bold text-foreground">لا توجد نتائج</p>
                <p className="mt-1 text-sm text-muted-foreground">جرّب تعديل البحث.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setSearch('')}>
                  مسح البحث
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : view === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const count = projectCounts.get(c.id) ?? 0
            return (
              <Card key={c.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Users className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/clients/${c.id}`}
                        className="block truncate text-sm font-extrabold text-foreground hover:text-primary"
                      >
                        {c.name}
                      </Link>
                      {c.companyName && (
                        <p className="truncate text-xs text-muted-foreground">{c.companyName}</p>
                      )}
                    </div>
                  </div>
                  <ClientActions client={c} projectCount={count} onDelete={handleDelete} />
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                  {c.email && (
                    <p className="flex items-center gap-1.5 truncate" dir="ltr">
                      <Mail className="size-3.5 shrink-0" />
                      <span className="truncate">{c.email}</span>
                    </p>
                  )}
                  {c.phone && (
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Phone className="size-3.5 shrink-0" />
                      {c.phone}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FolderKanban className="size-3.5" />
                    {count} مشروع
                  </span>
                  <span className="text-xs text-muted-foreground">
                    أُضيف {formatDate(c.createdAt)}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {filtered.map((c) => {
              const count = projectCounts.get(c.id) ?? 0
              return (
                <div key={c.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/clients/${c.id}`}
                      className="block truncate text-sm font-extrabold text-foreground hover:text-primary"
                    >
                      {c.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.companyName ? `${c.companyName} · ` : ''}
                      {c.email || c.phone || '—'}
                    </p>
                  </div>
                  <span className="hidden text-xs text-muted-foreground sm:block">
                    {count} مشروع
                  </span>
                  <span className="hidden text-xs text-muted-foreground md:block">
                    {formatDate(c.createdAt)}
                  </span>
                  <ClientActions client={c} projectCount={count} onDelete={handleDelete} />
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Delete dialog — handles linked projects choice */}
      {deleteTarget && deleteTarget.count === 0 && (
        <ConfirmDialog
          open
          title="حذف العميل"
          description={`هل أنت متأكد من حذف «${deleteTarget.client.name}»؟ لا يمكن التراجع عن هذا الإجراء.`}
          confirmLabel="حذف"
          danger
          busy={deleting}
          onConfirm={() => performDelete(false)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      {deleteTarget && deleteTarget.count > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 p-6">
              <div>
                <h3 className="text-lg font-extrabold text-foreground">حذف العميل</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  العميل «{deleteTarget.client.name}» مرتبط بـ{' '}
                  <span className="font-bold text-foreground">{deleteTarget.count} مشروع</span>.
                  لن تُحذف المشاريع — يمكنك فقط إلغاء العملية أو فك ارتباط العميل
                  مع الاحتفاظ بجميع بيانات المشاريع.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                  إلغاء
                </Button>
                <Button
                  variant="danger"
                  disabled={deleting}
                  onClick={() => performDelete(true)}
                >
                  {deleting && <Loader2 className="size-4 animate-spin" />}
                  فك الارتباط وحذف العميل
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
