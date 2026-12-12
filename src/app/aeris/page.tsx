import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = 'AERIS — 琥珀の入り江'
const description = '桟橋の先へ泳いだり、山を越えて空を飛んだり。昼、夕暮れ、オーロラの夜を切り替えながら、16種類のブロックで自由に建築できるブラウザゲームです。'
const url = 'https://azuret.me/aeris'
const image = 'https://azuret.me/art/aeris.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/aeris.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '夕日が映る入り江と琥珀灯のともる桟橋' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export default function AerisPage() {
  return (
    <Exhibition
      slug="aeris"
      title={title}
      heading={<><span>琥珀の入り江</span><span lang="en">AERIS</span></>}
      editions={<a href="/art/aeris.html" download="AERIS.html">オフライン版を保存</a>}
    >
      <p>{description}</p>
      <dl>
        <dt>移動</dt>
        <dd>画面をクリックして開始。WASD で歩き、Space でジャンプ。F で飛行を切り替え、Space で上昇、Q で下降します。</dd>
        <dt>建築</dt>
        <dd>左クリックで壊し、右クリックで置きます。E で素材を選び、Z で元に戻せます。</dd>
        <dt>タッチ</dt>
        <dd>左のスティックで移動し、スワイプで見回します。中央で狙ってタップで壊し、立方体のボタンで置きます。</dd>
        <dt>設定</dt>
        <dd>Esc または歯車で設定を開けます。WebGL 2 が必要です。動きが重いときは画質を「軽量」に変更してください。</dd>
        <dt>保存</dt>
        <dd>建築はこのブラウザに自動保存されます。オフライン版や別の端末に移すには、設定の「書き出す」と「読み込む」を使ってください。</dd>
      </dl>
    </Exhibition>
  )
}
