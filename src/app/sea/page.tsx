import type { Metadata } from 'next'
import Exhibition from '../../components/Exhibition'
import { siteIdentity } from '../../config/siteConfig'

const title = '一匹の海'
const description = '留守番電話に残った母の息継ぎ、〇・八秒。その一瞬に広がる百層の海を潜り、金色の光を選んで自分だけの旋律をつくる、音と映像と詩の作品。'
const url = 'https://azuret.me/sea'
const image = 'https://azuret.me/art/sea.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/sea.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '青と金の小魚からなる鯨の体に、八つの小さな景色が浮かぶ' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export default function SeaPage() {
  return (
    <Exhibition
      slug="sea"
      title={title}
      duration={134}
      editions={
        <>
          <a data-ga-cta="sea_film" href="/art/sea.mp4">短編映像を観る</a>
          <a data-ga-cta="sea_print" href="/art/sea-8k.jpg">8K原画をひらく</a>
          <a data-ga-cta="sea_download" href="/art/sea.html" download="一匹の海.html">オフライン版を保存</a>
        </>
      }
    >
      <p>母が死んで、<br />わたしは声を一匹、飼うことになった。</p>
      <p>留守番電話の「もしもし」と「わたし」のあいだ。母が息を吸う、〇・八秒。<br />その一瞬に、百層の海が広がっています。</p>
      <dl>
        <dt>短編</dt>
        <dd>「物語を観る」で、音楽と詩を重ねた2分14秒の短編が始まります。</dd>
        <dt>潜る</dt>
        <dd>金色の光を選ぶたびに一音が残ります。左下の矢印でひとつ前の層に戻れます。</dd>
        <dt>航跡</dt>
        <dd>左下の層名から「瞳で聴く」を選ぶと、辿った道が光と音に変わります。航路の数字を控えておくと、同じ景色に戻れます。</dd>
        <dt>キー</dt>
        <dd>1〜8 で潜る、← で戻る、M で消音、F で全画面、H で表示を隠します。</dd>
        <dt>環境</dt>
        <dd>WebGL 2 が使えない環境では静止画で上演します。短編映像は下のリンクからご覧ください。</dd>
      </dl>
    </Exhibition>
  )
}
