'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Database,
  Download,
  HardDrive,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { clearSession, getSession } from '@/lib/auth'
import { getOwnerAuth } from '@/lib/auth'
import type { OwnerAuthRecord } from '@/lib/db'
import {
  APP_VERSION,
  createBackup,
  downloadBackup,
  getStorageStats,
  restoreBackup,
  validateBackup,
  type BackupFile,
} from '@/lib/backup'
import { revalidateAll } from '@/hooks/use-data'
import { formatDateTime } from '@/lib/utils'

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function SettingsPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [owner, setOwner] = useState<OwnerAuthRecord | null>(null)
  const [storageUsed, setStorageUsed] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null)
  const [clearConfirm, setClearConfirm] = useState('')
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    void (async () => {
      const record = await getOwnerAuth()
      setOwner(record ?? null)
      const stats = await getStorageStats()
      setStorageUsed(stats.usedBytes)
    })()
  }, [])

  async function handleExport() {
    setExporting(true)
    try {
      const { file, summary } = await createBackup()
      downloadBackup(file)
      toast.success('تم تصدير النسخة الاحتياطية', {
        description: `${summary.counts.projects} مشروع، ${summary.counts.clients} عميل، ${summary.counts.images} صورة`,
      })
    } catch (err) {
      toast.error('فشل تصدير النسخة الاحتياطية', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setExporting(false)
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImporting(true)
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const backup = validateBackup(parsed)
      setPendingBackup(backup)
    } catch (err) {
      toast.error('ملف النسخة الاحتياطية غير صالح', {
        description: err instanceof Error ? err.message : 'تعذّر قراءة الملف.',
      })
    } finally {
      setImporting(false)
    }
  }

  async function confirmImport() {
    if (!pendingBackup) return
    setImporting(true)
    try {
      await restoreBackup(pendingBackup)
      await revalidateAll()
      toast.success('تمت استعادة النسخة الاحتياطية بنجاح')
      setPendingBackup(null)
    } catch (err) {
      toast.error('فشلت استعادة النسخة الاحتياطية', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setImporting(false)
    }
  }

  async function handleClearAll() {
    if (clearConfirm.trim() !== 'DELETE') return
    setClearing(true)
    try {
      const { clearStore } = await import('@/lib/db')
      for (const store of [
        'clients',
        'projects',
        'payments',
        'activities',
        'images',
        'settings',
        'meta',
      ] as const) {
        await clearStore(store)
      }
      // Re-create the owner account after wiping settings.
      // Session is cleared so the user lands on the setup screen again.
      clearSession()
      await revalidateAll()
      toast.success('تم مسح جميع البيانات')
      router.replace('/login')
      router.refresh()
    } catch (err) {
      toast.error('فشل مسح البيانات', {
        description: err instanceof Error ? err.message : undefined,
      })
      setClearing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">الإعدادات</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          إعدادات الحساب والتخزين والنسخ الاحتياطي.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-primary" />
              حساب المالك
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">البريد الإلكتروني</span>
              <span className="font-bold" dir="ltr">
                {owner?.email ?? getSession()?.email ?? '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">الاسم</span>
              <span className="font-bold">{owner?.name ?? '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">تاريخ إنشاء الحساب</span>
              <span className="font-bold">{formatDateTime(owner?.createdAt)}</span>
            </div>
            <div className="rounded-lg bg-surface p-3 text-xs leading-relaxed text-muted-foreground">
              تُخزَّن كلمة المرور كـ hash باستخدام PBKDF2-SHA256 داخل IndexedDB —
              لا يُحفظ النص الأصلي أبداً. هذه حماية وصول محلية فقط وليست
              مصادقة على مستوى الخادم.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              تخزين البيانات
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">محرك التخزين</span>
              <span className="font-bold">IndexedDB (محلي)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">التقدير المستخدم</span>
              <span className="font-bold" dir="ltr">
                {storageUsed === null ? '…' : formatBytes(storageUsed)}
              </span>
            </div>
            <div className="rounded-lg bg-surface p-3 text-xs leading-relaxed text-muted-foreground">
              جميع بيانات التطبيق — المشاريع والعملاء والمدفوعات والصور —
              محفوظة داخل متصفحك الحالي فقط. لا توجد قاعدة بيانات خارجية أو
              تخزين سحابي. بياناتك لا تنتقل معك إلى متصفح أو جهاز آخر إلا عبر
              النسخ الاحتياطي.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="size-4 text-primary" />
            النسخ الاحتياطي والاستعادة
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            صدّر جميع بياناتك — بما فيها الصور — في ملف JSON واحد، أو استعد
            نسخة سابقة. يُنصح بأخذ نسخة دورية لأن البيانات محلية فقط.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={handleExport} disabled={exporting}>
              {exporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              تصدير نسخة احتياطية
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              {importing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              استيراد نسخة احتياطية
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-danger">
            <ShieldAlert className="size-4" />
            منطقة الخطر
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3 rounded-lg border border-danger/20 bg-red-50/50 p-4">
            <p className="text-sm text-foreground">
              تسجيل الخروج
            </p>
            <Button variant="outline" onClick={() => { clearSession(); router.replace('/login'); router.refresh() }}>
              <LogOut className="size-4" />
              تسجيل الخروج من هذا الجهاز
            </Button>
          </div>
          <div className="space-y-3">
            <Label htmlFor="clear-confirm" className="text-danger">
              مسح جميع البيانات نهائياً
            </Label>
            <p className="text-xs text-muted-foreground">
              سيؤدي هذا إلى حذف كل المشاريع والعملاء والمدفوعات والصور
              والإعدادات من IndexedDB — بما في ذلك حسابك — دون إمكانية التراجع.
              صدّر نسخة احتياطية أولاً. اكتب <span dir="ltr" className="font-bold">DELETE</span> للتأكيد.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Input
                id="clear-confirm"
                dir="ltr"
                className="max-w-56 text-left"
                placeholder="DELETE"
                value={clearConfirm}
                onChange={(e) => setClearConfirm(e.target.value)}
              />
              <Button
                variant="danger"
                disabled={clearConfirm.trim() !== 'DELETE' || clearing}
                onClick={handleClearAll}
              >
                {clearing ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                مسح كل شيء
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>معلومات التطبيق</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <div className="flex justify-between">
            <span>الإصدار</span>
            <span className="font-bold" dir="ltr">
              v{APP_VERSION}
            </span>
          </div>
          <div className="mt-2 flex justify-between">
            <span>البنية</span>
            <span className="font-bold">Local-First — بدون خادم</span>
          </div>
          <div className="mt-4 rounded-lg bg-surface p-3 text-xs leading-relaxed">
            تنبيه أمني: هذا التطبيق للتحكم في الوصول المحلي فقط. أي شخص لديه
            وصول كامل إلى ملفات المتصفح أو جهازك يستطيع تجاوز تسجيل الدخول
            وقراءة IndexedDB. لا تستخدمه لحماية معلومات شديدة الحساسية دون
            تشفير إضافي على مستوى الجهاز.
          </div>
        </CardContent>
      </Card>

      {/* Import confirmation modal */}
      {pendingBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>تأكيد استيراد نسخة احتياطية</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-surface p-3 text-sm">
                <p>
                  تاريخ النسخة:{' '}
                  <span className="font-bold">{formatDateTime(pendingBackup.createdAt)}</span>
                </p>
                <p className="mt-1">
                  الإصدار:{' '}
                  <span className="font-bold" dir="ltr">
                    {pendingBackup.appVersion} (backup v{pendingBackup.version})
                  </span>
                </p>
                <p className="mt-1">
                  المحتويات:{' '}
                  <span className="font-bold">
                    {pendingBackup.data.projects.length} مشروع،{' '}
                    {pendingBackup.data.clients.length} عميل،{' '}
                    {pendingBackup.data.payments.length} دفعة،{' '}
                    {pendingBackup.images.length} صورة
                  </span>
                </p>
              </div>
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
                تحذير: الاستيراد سيستبدل جميع البيانات الحالية في هذا المتصفح
                بمحتوى النسخة الاحتياطية.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPendingBackup(null)} disabled={importing}>
                  إلغاء
                </Button>
                <Button onClick={confirmImport} disabled={importing}>
                  {importing && <Loader2 className="size-4 animate-spin" />}
                  استبدال البيانات واستيراد
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
