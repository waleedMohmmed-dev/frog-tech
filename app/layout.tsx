import type { Metadata, Viewport } from 'next'
import { Tajawal } from 'next/font/google'
import { Toaster } from '@/components/toaster'
import './globals.css'

const tajawal = Tajawal({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-tajawal',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'FrogTech — إدارة الأعمال',
    template: '%s | FrogTech',
  },
  description: 'نظام إدارة أعمال خاص يعمل محلياً داخل المتصفح.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0e9488',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${tajawal.variable} bg-background`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
