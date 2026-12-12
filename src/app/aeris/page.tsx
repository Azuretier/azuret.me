import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = 'AERIS — 琥珀の入り江'
const description = '夕暮れの入り江で家を建て、朱色のゲートをくぐって溶岩の海が広がる異世界へ。日食の空を舞う星竜アステルに挑める、一人用のボクセルゲームです。'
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
        <dd>画面をクリックして開始。WASD で歩き、Space でジャンプ。V で一人称、背面、正面の順に視点が変わります。</dd>
        <dt>冒険</dt>
        <dd>J でサバイバルに切り替え、集めた素材でクラフト。葉 2 個で携帯食を作り、B で食べて回復できます。</dd>
        <dt>星竜</dt>
        <dd>ゲートか R で熔星のカルデラへ。胸の光を狙って C を長押しし、火球や地面の赤い輪を避けましょう。R で帰還できます。</dd>
        <dt>建築</dt>
        <dd>左クリックで壊し、右クリックで設置。E で素材を選びます。クリエイティブでは F で飛行、Z で編集の取り消しができます。</dd>
        <dt>タッチ</dt>
        <dd>左のスティックで移動、スワイプで見回し、タップで採集。左上の「冒険」でモード切り替えと異世界への移動、目のボタンで視点切り替え、星の長押しで攻撃できます。</dd>
        <dt>設定</dt>
        <dd>Esc または歯車で設定を開けます。WebGL 2 が必要です。動きが重いときは画質を「軽量」に変更してください。</dd>
        <dt>保存</dt>
        <dd>モードごとに建築と撃破記録をブラウザに自動保存します。別の端末やオフライン版に移すには設定の「書き出す」と「読み込む」を使います。</dd>
      </dl>
    </Exhibition>
  )
}
