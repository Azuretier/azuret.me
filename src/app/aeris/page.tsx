import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = 'AERIS — 星環の遺跡'
const description = '6つの職業と144本の装備で星環の遺跡へ。仲間と巨像や星竜に挑み、夕暮れの入り江に自分の街を築こう。1人でも、最大4人の協力プレイでも楽しめるボクセルアクションRPGです。'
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

export default function AerisPage() {
  return (
    <Exhibition
      slug="aeris"
      title={title}
      heading={<><span>星環の遺跡</span><span lang="en">AERIS</span></>}
      editions={<a href="/art/aeris.html" download="AERIS.html">オフライン版を保存</a>}
    >
      <p>{description}</p>
      <dl>
        <dt>出発</dt>
        <dd>「星環の遺跡へ」で冒険を開始。目の前のミナと N で話すと、最初の装備に使える鉄が手に入ります。J で任務を確認し、3つの祭壇を目指しましょう。</dd>
        <dt>操作</dt>
        <dd>WASD で移動、Space でジャンプ。装備中は空中でもう一度跳べます。V で一人称・背面・正面を切り替えます。H で操作一覧、Esc で設定を開けます。</dd>
        <dt>戦闘</dt>
        <dd>L でロックオン、左クリック長押しで連撃、Q で職業技、U で奥義。攻撃が当たる直前に Shift で回避し、すぐに攻撃すると反撃できます。4ヒットつないだら Tab で交代追撃。アドベンチャーでは 1〜6 で交代する職を指定できます。</dd>
        <dt>装備</dt>
        <dd>I で職業と素材を選択。剣士は剣、星術師は杖、影使いは短剣、竜騎士は槍、重戦士はハンマー、弓使いは弓を装備できます。素材は鉱脈や敵から入手するか、星貨で交換できます。</dd>
        <dt>星竜</dt>
        <dd>星門か R で熔星のカルデラへ。星竜アステルの胸の光を狙い、C で星光を連射。体勢を崩したら追撃しましょう。倒すと星冠と全職の熔星装備が手に入ります。</dd>
        <dt>試練</dt>
        <dd>星冠を持ってミナに報告すると、装備を引き継いで挑む「星環の試練」が開きます。残光・月蝕・極星の3段階で最短の踏破記録を目指せます。</dd>
        <dt>建築</dt>
        <dd>J でモードを選択。クリエイティブでは F で飛行、サバイバルでは採集と食事ができます。X で装備をしまい、E でブロックを選択。左クリックで採集、右クリックで設置します。</dd>
        <dt>協力</dt>
        <dd>P でワールドを共有し、招待リンクで仲間を呼べます。K で現在地を知らせて合流しましょう。公開一覧への掲載と共同建築は任意です。参加者のセーブは別に保たれます。ホストが退出すると解散します。</dd>
        <dt>通信</dt>
        <dd>WebRTC で直接接続するため、相手に IP アドレスが伝わる場合があります。ネットワークによっては接続できません。オフライン版同士は通信文の交換で接続できます。</dd>
        <dt>タッチ</dt>
        <dd>左スティックで移動、スワイプで見回し、タップで攻撃。右下のボタンで技と回避、中央のレベル章で職業と装備を選びます。</dd>
        <dt>保存</dt>
        <dd>WebGL 2 対応ブラウザで動作します。モード別に進行を自動保存。設定からセーブの書き出しと読み込み、軽量画質、音楽とカメラ演出の切り替えができます。</dd>
      </dl>
    </Exhibition>
  )
}
