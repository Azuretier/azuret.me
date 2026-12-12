import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = 'Tidal Glass'
const description = 'ガラスの球をめぐる青とピンクの光が、らせんを描き、波へとほどける54秒のループ作品。画面に触れると光の糸に波紋が広がります。'
const url = 'https://azuret.me/tidal-glass'
const image = 'https://azuret.me/art/tidal-glass.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/tidal-glass.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '黒いガラスの球を取り巻く青とピンクの光の糸' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export default function TidalGlassPage() {
  return (
    <Exhibition slug="tidal-glass" title={title} duration={54}>
      <p>ガラスの球をめぐる光の糸が、らせんを描き、やがて波へとほどけます。画面に触れると、そこから波紋が広がります。</p>
      <p>「Cycle」では54秒で一周します。「Orbit」「Current」「Swell」を選ぶと、好きな動きを繰り返し鑑賞できます。</p>
      <dl>
        <dt>視点</dt>
        <dd>ドラッグで回転、ホイールやピンチで拡大・縮小。R で元の視点に戻ります。</dd>
        <dt>再生</dt>
        <dd>画面をタップするかマウスを動かすと、下に操作バーが現れます。スピーカーを押すと音が出ます。</dd>
        <dt>キー操作</dt>
        <dd>Space で再生・一時停止、M で音の切り替え、S で静止画を保存、F で全画面表示。</dd>
        <dt>描画</dt>
        <dd>WebGL 2 が使えない環境では静止画を表示します。</dd>
      </dl>
    </Exhibition>
  )
}
