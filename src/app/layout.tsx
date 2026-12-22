import type { Metadata } from 'next'
import './globals.css'
import { GoogleAnalytics } from '@next/third-parties/google'
import CtaAnalytics from '../components/CtaAnalytics'
import { LanguageProvider } from '../i18n/LanguageContext'

export const metadata: Metadata = {
  title: 'azuret.me - Documentation',
  description: 'The personal documentation site for azuret.me — a life spelled out in code, creativity, and connection.',
  icons: {
    icon: '/favicon.ico',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Noto+Sans+JP:wght@300;400;500;700&family=Noto+Sans+Thai:wght@300;400;500;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <LanguageProvider>
          {children}
        </LanguageProvider>
        {gaId && <><GoogleAnalytics gaId={gaId} /><CtaAnalytics /></>}
      </body>
    </html>
  )
}
