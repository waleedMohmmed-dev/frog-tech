import { AuthForm } from '@/components/auth/auth-form'
import { FrogLogo } from '@/components/logo'

export const metadata = { title: 'تسجيل الدخول' }

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10">
            <FrogLogo size={44} />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground">FrogTech</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            نظام إدارة الأعمال — خاص ومحلي بالكامل
          </p>
        </div>
        <AuthForm />
        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          تُخزَّن جميع البيانات محلياً في متصفحك فقط. تسجيل الدخول هنا هو حماية
          وصول محلية للتطبيق، وليس حماية على مستوى الخادم.
        </p>
      </div>
    </div>
  )
}
