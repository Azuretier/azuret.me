import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = 'Azuret Profile Archive'
const description = '2024年の自己紹介カードから、2026年の雨が降るエディタまで。azuret.net と azuret.me の歴代プロフィール6版を、当時のアニメーションとともに見比べられます。'
const url = 'https://azuret.me/archive'
const image = 'https://azuret.me/art/archive.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/archive.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 1440, height: 900, alt: '雨粒を背景に自己紹介とSNSリンクを表示するエディタ風のプロフィール' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export default function ArchivePage() {
  return (
    <Exhibition
      slug="archive"
      title={title}
      editions={<a data-ga-cta="archive_download" href="/art/archive.html" download="Azuret-Archive.html">全6版をオフライン保存</a>}
    >
      <p>2024年の自己紹介カードから、2026年の雨が降るエディタまで。Gitに残っていたコードをもとに、6つのプロフィールを復元しました。</p>
      <dl>
        <dt>見比べる</dt>
        <dd>上のタブから日付を選べます。スマートフォンではタブを横にスワイプできます。</dd>
        <dt>雨の背景</dt>
        <dd>初期表示では余白を広げています。「当時の余白」で元の配置に戻せます。</dd>
        <dt>リンク</dt>
        <dd>SNSのリンクやアカウント名は当時のものです。現在は移転している場合があります。</dd>
      </dl>
    </Exhibition>
  )
}
