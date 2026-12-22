import type { Metadata, Viewport } from 'next'
import { siteIdentity } from '../../config/siteConfig'
import ArtworkFrame from '../../components/ArtworkFrame'

const title = 'AERIS — 星環の遺跡'
const description = '6つの職業と144本の武器で星環の遺跡へ。武器に宿る術と4種のポーションを使いこなし、仲間と星竜に挑もう。夕暮れの入り江では自由な建築も。1人でも、最大4人の協力プレイでも楽しめるボクセルアクションRPGです。'
const url = 'https://azuret.me/aeris'
const image = 'https://azuret.me/art/aeris.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/aeris.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '夕日の差す星環の遺跡で記録官ミナと出会う探検家' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b1c2d',
}

export default function AerisPage() {
  return (
    <main lang="ja" aria-label={title} style={{ position: 'fixed', inset: 0, background: '#0b1c2d' }}>
      <ArtworkFrame
        artwork="aeris"
        title={title}
        allow="gamepad; fullscreen"
        style={{ display: 'block', width: '100%', height: '100%', border: 0 }}
      />
    </main>
  )
}
