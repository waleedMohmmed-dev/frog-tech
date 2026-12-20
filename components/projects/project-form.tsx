'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Globe,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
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
import { fetchOgPreview } from '@/lib/og'
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUS_LABELS,
  SUPPORTED_CURRENCIES,
  type Project,
  type ProjectStatus,
} from '@/lib/types'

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
  const [category, setCategory] = useState(project?.category ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(project?.websiteUrl ?? '')
  const [previewImageUrl, setPreviewImageUrl] = useState(project?.previewImageUrl ?? '')
  const [startDate, setStartDate] = useState(project?.startDate ?? '')
  const [completionDate, setCompletionDate] = useState(project?.completionDate ?? '')
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'in_progress')
  const [price, setPrice] = useState(project?.price?.toString() ?? '')
  const [currency, setCurrency] = useState(project?.currency ?? 'EGP')
  const [notes, setNotes] = useState(project?.notes ?? '')

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageRemoved, setImageRemoved] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [ogState, setOgState] = useState<'idle' | 'loading' | 'success' | 'failed'>('idle')
  const fetchedUrls = useRef<Set<string>>(new Set())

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

  async function tryFetchOg(url: string, force = false) {
    if (!url) return
    if (!force && fetchedUrls.current.has(url)) return
    fetchedUrls.current.add(url)
    setOgState('loading')
    const result = await fetchOgPreview(url)
    if (result.found && result.imageUrl) {
      setPreviewImageUrl(result.imageUrl)
      setOgState('success')
      toast.success('تم العثور على صورة معاينة تلقائية')
    } else {
      setOgState('failed')
    }
  }

  function handleUrlBlur() {
    const normalized = normalizeUrl(websiteUrl)
    if (normalized) {
      setWebsiteUrl(normalized)
      setErrors((e) => ({ ...e, websiteUrl: '' }))
      if (!imageFile && !existingImageId) void tryFetchOg(normalized)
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
    setPreviewImageUrl('')
  }

  function removeImage() {
    setImageFile(null)
    setImageRemoved(true)
    setPreviewImageUrl('')
    setOgState('idle')
    fetchedUrls.current.clear()
  }

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'اسم المشروع مطلوب.'
    const normalized = normalizeUrl(websiteUrl)
    if (websiteUrl.trim() && !normalized) next.websiteUrl = 'رابط الموقع غير صالح.'
    if (completionDate && startDate && completionDate < startDate) {
      next.completionDate = 'تاريخ الإنجاز لا يمكن أن يسبق تاريخ البدء.'
    }
    if (price.trim() && (!Number.isFinite(Number(price)) || Number(price) < 0)) {
      next.price = 'السعر المتفق عليه يجب أن يكون رقماً غير سالب.'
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
        previewImageUrl: previewImageUrl.trim() || undefined,
        description: description.trim() || undefined,
        category: category || undefined,
        startDate: startDate || undefined,
        completionDate: completionDate || undefined,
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

  const previewSrc = filePreviewUrl ?? existingBlobUrl ?? previewImageUrl ?? null

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Information */}
      <Card>
        <CardHeader>
          <CardTitle>المعلومات الأساسية</CardTitle>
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
            <Label htmlFor="category">التصنيف</Label>
            <Select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">بدون تصنيف</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">وصف المشروع</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نبذة عن المشروع ونطاق العمل…"
            />
          </div>
        </CardContent>
      </Card>

      {/* Website Information */}
      <Card>
        <CardHeader>
          <CardTitle>معلومات الموقع</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="websiteUrl">رابط الموقع</Label>
              <div className="flex gap-2">
                <Input
                  id="websiteUrl"
                  dir="ltr"
                  className="text-left"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  onBlur={handleUrlBlur}
                  placeholder="https://example.com"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="جلب صورة المعاينة تلقائياً"
                  disabled={ogState === 'loading' || !normalizeUrl(websiteUrl)}
                  onClick={() => {
                    const normalized = normalizeUrl(websiteUrl)
                    if (normalized) {
                      setWebsiteUrl(normalized)
                      void tryFetchOg(normalized, true)
                    }
                  }}
                >
                  {ogState === 'loading' ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )}
                </Button>
              </div>
              {errors.websiteUrl ? (
                <p className="text-xs font-medium text-danger">{errors.websiteUrl}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  يُحفظ الرابط كما هو؛ جلب الصورة التلقائية يعتمد على سماح الموقع —
                  ويمكنك دائماً رفع صورة يدوياً.
                </p>
              )}
              {ogState === 'failed' && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  تعذّر جلب صورة المعاينة تلقائياً (قيود CORS). يمكنك رفع صورة
                  من جهازك بدلاً من ذلك.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>صورة المعاينة</Label>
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
          </div>

          <div>
            <Label className="mb-1.5 block">معاينة الصورة</Label>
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
            {previewImageUrl && !imageFile && !existingBlobUrl && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Globe className="size-3" />
                صورة مستخرجة تلقائياً من الموقع
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>الجدول الزمني والحالة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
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
            <Label htmlFor="completionDate">تاريخ الإنجاز</Label>
            <Input
              id="completionDate"
              type="date"
              value={completionDate}
              onChange={(e) => setCompletionDate(e.target.value)}
            />
            {errors.completionDate && (
              <p className="text-xs font-medium text-danger">{errors.completionDate}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">حالة المشروع</Label>
            <Select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Financial Agreement */}
      <Card>
        <CardHeader>
          <CardTitle>الاتفاق المالي (اختياري)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="price">السعر المتفق عليه</Label>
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
          <p className="text-xs text-muted-foreground sm:col-span-2">
            السعر المتفق عليه لا يعني أن المبلغ تم استلامه — تُسجَّل الدفعات الفعلية
            لاحقاً من تبويب «المالية» في صفحة المشروع.
          </p>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle>ملاحظات إضافية</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات داخلية، تفاصيل الدفع، متطلبات خاصة…"
          />
        </CardContent>
      </Card>

      {/* Actions */}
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
