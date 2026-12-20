'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getOwnerAuth,
  hasOwnerAccount,
  setupOwner,
  startSession,
  verifyPassword,
} from '@/lib/auth'

type Mode = 'loading' | 'setup' | 'login'

export function AuthForm() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('loading')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const exists = await hasOwnerAccount()
        if (!cancelled) setMode(exists ? 'login' : 'setup')
      } catch {
        if (!cancelled) {
          setError('تعذّر الوصول إلى التخزين المحلي (IndexedDB).')
          setMode('login')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!email.trim() || !password) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور.')
      return
    }

    if (mode === 'setup') {
      if (password.length < 8) {
        setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.')
        return
      }
      if (password !== confirm) {
        setError('كلمتا المرور غير متطابقتين.')
        return
      }
    }

    setBusy(true)
    try {
      if (mode === 'setup') {
        await setupOwner(email, password, name)
        const record = await getOwnerAuth()
        startSession({ email: record?.email ?? email, name: record?.name ?? name })
        toast.success('تم إنشاء الحساب بنجاح')
      } else {
        const result = await verifyPassword(email, password)
        if (!result.ok) {
          setError('بيانات الدخول غير صحيحة.')
          setBusy(false)
          return
        }
        const record = await getOwnerAuth()
        startSession({ email: record?.email ?? email, name: result.name })
        toast.success('مرحباً بعودتك')
      }
      router.replace('/dashboard')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.')
      setBusy(false)
    }
  }

  if (mode === 'loading') {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          جارٍ التحميل…
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mode === 'setup' ? 'إنشاء حساب المالك' : 'تسجيل الدخول'}</CardTitle>
        {mode === 'setup' && (
          <p className="text-sm text-muted-foreground">
            هذه أول مرة تشغّل فيها التطبيق. أنشئ حساب المالك الوحيد — لا توجد
            صفحة تسجيل عامة.
          </p>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'setup' && (
            <div className="space-y-1.5">
              <Label htmlFor="name">الاسم (اختياري)</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك"
                autoComplete="name"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              className="text-left"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              dir="ltr"
              className="text-left"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'setup' ? '8 أحرف على الأقل' : '••••••••'}
              autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
              required
            />
          </div>
          {mode === 'setup' && (
            <div className="space-y-1.5">
              <Label htmlFor="confirm">تأكيد كلمة المرور</Label>
              <Input
                id="confirm"
                type="password"
                dir="ltr"
                className="text-left"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          )}
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'جارٍ المعالجة…' : mode === 'setup' ? 'إنشاء الحساب' : 'دخول'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
