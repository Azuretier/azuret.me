import type { Metadata, Viewport } from 'next'
import { siteIdentity } from '../../config/siteConfig'

const title = 'AERIS — 琥珀の入り江'
const description = '夕暮れの入り江でブロックを積み、自分だけの島を作ろう。空を飛んで自由に建築できるクリエイティブと、素材を集めて暮らすサバイバル。1人でも、最大4人の協力プレイでも楽しめます。'
const url = 'https://azuret.me/aeris'
const image = 'https://azuret.me/art/aeris.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/aeris.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '琥珀の入り江を見渡すプレイヤーと夕日に照らされた木々' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b1c2d',
}

export default function AerisPage() {
  return (
    <main lang="ja" aria-label={title} style={{ position: 'fixed', inset: 0, background: '#0b1c2d' }}>
      <iframe
        title={title}
        src="/art/aeris.html"
        allow="gamepad; fullscreen"
        allowFullScreen
        style={{ display: 'block', width: '100%', height: '100%', border: 0 }}
      />
    </main>
  )
}
