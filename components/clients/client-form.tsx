'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useClients, revalidateAll } from '@/hooks/use-data'
import { createClient, updateClient } from '@/lib/repo'
import type { Client } from '@/lib/types'

const PHONE_RE = /^\+?[0-9\s\-()]{5,20}$/

interface ClientFormProps {
  client?: Client
}

export function ClientForm({ client }: ClientFormProps) {
  const router = useRouter()
  const isEdit = !!client
  const { data: clients } = useClients()

  const [name, setName] = useState(client?.name ?? '')
  const [companyName, setCompanyName] = useState(client?.companyName ?? '')
  const [phone, setPhone] = useState(client?.phone ?? '')
  const [notes, setNotes] = useState(client?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!name.trim()) {
      next.name = 'اسم العميل مطلوب.'
    } else {
      const dup = clients?.find(
        (c) =>
          c.id !== client?.id &&
          c.name.trim().toLowerCase() === name.trim().toLowerCase(),
      )
      if (dup) next.name = `يوجد عميل بنفس الاسم: «${dup.name}» — تحقق قبل المتابعة.`
    }
    if (phone.trim() && !PHONE_RE.test(phone.trim())) {
      next.phone = 'رقم الهاتف غير صالح — يُسمح بالأرقام والرموز + - ( ) ومسافات.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || !validate()) return
    setSaving(true)
    try {
      const fields = {
        name: name.trim(),
        companyName: companyName.trim() || undefined,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
      }
      if (isEdit) {
        await updateClient(client.id, fields)
        toast.success('تم تحديث بيانات العميل')
      } else {
        await createClient(fields)
        toast.success('تمت إضافة العميل بنجاح')
      }
      await revalidateAll()
      router.push('/clients')
      router.refresh()
    } catch (err) {
      toast.error('فشل حفظ العميل', {
        description: err instanceof Error ? err.message : undefined,
      })
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>بيانات العميل</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">اسم العميل *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل"
            />
            {errors.name && <p className="text-xs font-medium text-danger">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="companyName">اسم البراند</Label>
            <Input
              id="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="اسم البراند أو النشاط التجاري"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="phone">رقم التليفون</Label>
            <Input
              id="phone"
              dir="ltr"
              className="text-left"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+20 1X XXX XXXX"
            />
            {errors.phone && <p className="text-xs font-medium text-danger">{errors.phone}</p>}
            <p className="text-xs text-muted-foreground">
              يُستخدم الرقم لفتح محادثة WhatsApp مباشرة — يُفضّل الصيغة الدولية.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="notes">ملاحظات</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات عن العميل…"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>
          إلغاء
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {isEdit ? 'حفظ التغييرات' : 'إضافة العميل'}
        </Button>
      </div>
    </form>
  )
}
