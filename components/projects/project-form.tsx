'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ClientPicker, type ClientSelection } from '@/components/projects/client-picker'
import { useImageUrl, revalidateAll, revalidateProjects } from '@/hooks/use-data'
import { createProject, updateProject } from '@/lib/repo'
import {
  MAX_IMAGE_BYTES,
  deleteStoredImage,
  linkImageToProject,
  normalizeUrl,
  saveImage,
} from '@/lib/images'
import {
  PROJECT_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
  type Project,
  type ProjectStatus,
} from '@/lib/types'

const FORM_STATUSES: ProjectStatus[] = ['in_progress', 'completed', 'on_hold']

interface ProjectFormProps {
  project?: Project
}

export function ProjectForm({ project }: ProjectFormProps) {
  const router = useRouter()
  const isEdit = !!project

  const [name, setName] = useState(project?.name ?? '')
  const [clientSel, setClientSel] = useState<ClientSelection>({
    clientId: project?.clientId,
    clientName: project?.clientName,
  })
  const [description, setDescription] = useState(project?.description ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(project?.websiteUrl ?? '')
  const [startDate, setStartDate] = useState(project?.startDate ?? '')
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'in_progress')
  const [price, setPrice] = useState(project?.price?.toString() ?? '')
  const [currency, setCurrency] = useState(project?.currency ?? 'EGP')
  const [notes, setNotes] = useState(project?.notes ?? '')

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageRemoved, setImageRemoved] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const existingImageId =
    isEdit && !imageRemoved ? project?.imageId : undefined
  const existingBlobUrl = useImageUrl(existingImageId)
  const filePreviewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : null),
    [imageFile],
  )

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl)
    }
  }, [filePreviewUrl])

  function handleUrlBlur() {
    const normalized = normalizeUrl(websiteUrl)
    if (normalized) {
      setWebsiteUrl(normalized)
      setErrors((e) => ({ ...e, websiteUrl: '' }))
    } else if (websiteUrl.trim()) {
      setErrors((e) => ({ ...e, websiteUrl: 'رابط غير صالح' }))
    }
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImageError(null)
    if (!file.type.startsWith('image/')) {
      setImageError('الملف يجب أن يكون صورة.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('حجم الصورة يجب ألا يتجاوز 5MB.')
      return
    }
    setImageFile(file)
    setImageRemoved(false)
  }

  function removeImage() {
    setImageFile(null)
    setImageRemoved(true)
  }

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'اسم المشروع مطلوب.'
    if (websiteUrl.trim() && !normalizeUrl(websiteUrl)) {
      next.websiteUrl = 'رابط الموقع غير صالح.'
    }
    if (price.trim() && (!Number.isFinite(Number(price)) || Number(price) < 0)) {
      next.price = 'السعر يجب أن يكون رقماً غير سالب.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || !validate()) return
    setSaving(true)

    const normalizedUrl = normalizeUrl(websiteUrl) ?? undefined

    try {
      let imageId: string | undefined = existingImageId
      if (imageFile) {
        const saved = await saveImage({
          blob: imageFile,
          name: imageFile.name,
          projectId: isEdit ? project.id : undefined,
        })
        imageId = saved.id
        if (project?.imageId && project.imageId !== saved.id) {
          await deleteStoredImage(project.imageId).catch(() => {})
        }
      } else if (imageRemoved && project?.imageId) {
        await deleteStoredImage(project.imageId).catch(() => {})
        imageId = undefined
      }

      const fields = {
        name: name.trim(),
        clientId: clientSel.clientId || undefined,
        clientName: clientSel.clientName?.trim() || undefined,
        websiteUrl: normalizedUrl,
        previewImageUrl: isEdit ? project.previewImageUrl : undefined,
        description: description.trim() || undefined,
        startDate: startDate || undefined,
        status,
        price: price.trim() ? Number(price) : undefined,
        currency: currency || undefined,
        notes: notes.trim() || undefined,
        imageId,
      }

      if (isEdit) {
        await updateProject(project.id, fields)
        toast.success('تم تحديث المشروع')
      } else {
        const created = await createProject(fields)
        if (created.imageId) {
          await linkImageToProject(created.imageId, created.id).catch(() => {})
        }
        toast.success('تمت إضافة المشروع بنجاح')
      }
      await revalidateProjects()
      await revalidateAll()
      router.push('/projects')
      router.refresh()
    } catch (err) {
      toast.error('فشل حفظ المشروع', {
        description: err instanceof Error ? err.message : undefined,
      })
      setSaving(false)
    }
  }

  const previewSrc = filePreviewUrl ?? existingBlobUrl ?? project?.previewImageUrl ?? null
  const statusOptions = FORM_STATUSES.includes(status)
    ? FORM_STATUSES
    : [...FORM_STATUSES, status]

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>بيانات المشروع</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="name">اسم المشروع *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: موقع شركة الأفق"
            />
            {errors.name && <p className="text-xs font-medium text-danger">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client">العميل</Label>
            <ClientPicker value={clientSel} onChange={setClientSel} />
            {!clientSel.clientId && clientSel.clientName && (
              <p className="text-xs text-muted-foreground">بدون ربط بسجل عميل</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status">حالة المشروع</Label>
            <Select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">الوصف</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نبذة عن المشروع ونطاق العمل…"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="websiteUrl">رابط الموقع</Label>
            <Input
              id="websiteUrl"
              dir="ltr"
              className="text-left"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              onBlur={handleUrlBlur}
              placeholder="https://example.com"
            />
            {errors.websiteUrl && (
              <p className="text-xs font-medium text-danger">{errors.websiteUrl}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="startDate">تاريخ البدء</Label>
            <Input
              id="startDate"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="price">السعر (اختياري)</Label>
            <Input
              id="price"
              type="number"
              min="0"
              step="0.01"
              dir="ltr"
              className="text-left"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
            />
            {errors.price && (
              <p className="text-xs font-medium text-danger">{errors.price}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="currency">العملة</Label>
            <Select
              id="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>صورة المعاينة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-4" />
                {previewSrc ? 'استبدال الصورة' : 'رفع صورة'}
              </Button>
              {previewSrc && (
                <Button type="button" variant="outline" size="sm" onClick={removeImage}>
                  <Trash2 className="size-4" />
                  إزالة
                </Button>
              )}
            </div>
            {imageError && (
              <p className="text-xs font-medium text-danger">{imageError}</p>
            )}
            <p className="text-xs text-muted-foreground">
              تُخزَّن الصور المرفوعة محلياً في IndexedDB (حتى 5MB).
            </p>
          </div>
          <div>
            <Label className="mb-1.5 block">معاينة</Label>
            {previewSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewSrc}
                alt="معاينة المشروع"
                className="h-44 w-full rounded-lg border border-border object-cover"
              />
            ) : (
              <div className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface text-muted-foreground">
                <ImagePlus className="size-8 opacity-50" />
                <span className="text-xs">لا توجد صورة معاينة</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ملاحظات</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات داخلية، متطلبات خاصة…"
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>
          إلغاء
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {isEdit ? 'حفظ التغييرات' : 'إضافة المشروع'}
        </Button>
      </div>
    </form>
  )
}
