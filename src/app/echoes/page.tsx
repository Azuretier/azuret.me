import type { Metadata, Viewport } from 'next'
import Image from 'next/image'
import { siteIdentity } from '../../config/siteConfig'
import styles from './echoes.module.css'

const title = '天穹の残響 — Echoes of the Empyrean'
const description = '六つの浮島を飛び巡る、PCブラウザ向けの3DアクションRPG。個人開発の参考に、TypeScriptとThree.jsで作ったプロトタイプのソースコードを公開しています。'
const url = 'https://azuret.me/echoes'
const image = 'https://azuret.me/art/echoes.jpg'
const repo = 'https://github.com/Azuretier/echoes-of-the-empyrean'
const play = '/echoes/play/index.html'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/echoes.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '空中都市で守護者と対峙する星騎士リュシア' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export const viewport: Viewport = { themeColor: '#081625' }

const examples = [
  {
    name: '橋を跳び、翼を広げる', still: 'bridge', path: 'sim/hero.ts',
    text: '足場の端でジャンプして、スペースキーを押したままにしてみてください。上昇から滑空へ切り替わる条件と、落下速度の変化を追えます。',
  },
  {
    name: '遠くの島を描き分ける', still: 'islands', path: 'world/index.ts',
    text: '遠くから近づくと、島の輪郭に建物や装飾が加わります。カメラとの距離と画質設定で、どこまで描くかを決めています。',
  },
  {
    name: '表情を立体でつくる', still: 'lucia', path: 'hero/head.ts',
    text: 'タイトルの「星装の間」で目や顎の形を変えてみましょう。顔の形状やまぶたの動きが、立体モデルにどう反映されるかを読めます。',
  },
]

function Arrow() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 16 16 4M5 4h11v11" />
    </svg>
  )
}

export default function EchoesPage() {
  return (
    <main lang="ja" className={styles.page}>
      <section className={styles.hero} aria-label="作品紹介">
        <div className={styles.scene}>
          <Image src="/art/echoes/flight.webp" alt="翼を広げ、雲海に浮かぶ都市へ飛ぶリュシア" fill priority sizes="(max-width: 760px) 100vw, 78vw" />
        </div>
        <nav className={styles.nav} aria-label="ページ内とサイトの移動">
          <a data-ga-cta="echoes_nav_home" href="/" className={styles.brand}><span aria-hidden="true">←</span> azuret.me</a>
          <a data-ga-cta="echoes_nav_controls" href="#controls">遊び方</a>
          <a data-ga-cta="echoes_nav_source" href="#source">実装を読む</a>
        </nav>
        <div className={styles.intro}>
          <h1>
            <img width="960" height="350" src="/art/echoes/emblem.svg" alt="天穹の残響" />
            <span lang="en">Echoes of the Empyrean</span>
          </h1>
          <p className={styles.story}>雲海に浮かぶ六つの島。<br />翼を失った星騎士リュシアは、<br />天空の鐘を鳴らすため、三つの音を探す。</p>
          <div className={styles.actions}>
            <a data-ga-cta="echoes_hero_play" href={play} className={styles.play}>
              <svg aria-hidden="true" width="14" height="16" viewBox="0 0 14 16" fill="currentColor"><path d="M1 1v14l12-7z" /></svg>
              ゲームを始める
            </a>
            <a data-ga-cta="echoes_hero_github" href={repo}>GitHub でソースを見る <Arrow /></a>
          </div>
          <p className={styles.specs}>PC ブラウザ専用　/　WebGL 2　/　キーボード・マウス</p>
        </div>
      </section>

      <div className={styles.content}>
        <section id="source" className={styles.source}>
          <div className={styles.heading}>
            <img src="/art/echoes.svg" width="34" height="36" alt="" />
            <h2>実装を読む</h2>
            <span lang="en">TypeScript &nbsp; / &nbsp; Three.js</span>
          </div>
          <p>個人でゲームを作っている方が、気になった動きを手元で試せるように、ソースコードとテストを公開しています。<br />このプロトタイプは OpenAI の GPT-6.3 Astra を使って制作しました。公開版には環境音と効果音が入っています。</p>
          <div className={styles.examples}>
            {examples.map(example => (
              <a data-ga-cta={`echoes_source_${example.still}`} href={`${repo}/blob/main/src/${example.path}`} key={example.path}>
                <Image src={`/art/echoes/${example.still}.png`} alt="" width={1920} height={1080} sizes="(max-width: 760px) 92vw, (max-width: 1300px) 30vw, 390px" />
                <h3>{example.name}</h3>
                <p>{example.text}</p>
                <span><code>src/{example.path}</code> <Arrow /></span>
              </a>
            ))}
          </div>
          <a data-ga-cta="echoes_readme" className={styles.readme} href={`${repo}#readme`}>手元で動かす手順とテストを見る <Arrow /></a>
        </section>

        <section id="controls" className={styles.controls}>
          <h2>遊び方</h2>
          <div>
            <p>PC 版の Chrome または Edge で開き、「旅を始める」から外見を選びます。進行はこのブラウザに自動保存されます。</p>
            <dl>
              <dt>移動と視点</dt><dd>W A S D で移動、マウスか矢印キーで視点を変更</dd>
              <dt>最初の橋</dt><dd>W で助走し、金色の星を目印に Space を着地まで長押し</dd>
              <dt>飛行</dt><dd>翼を取り戻したら F で開閉、Space で上昇、X で下降</dd>
              <dt>メニュー</dt><dd>Esc で操作方法や環境設定、M で消音、F10 で全画面</dd>
            </dl>
            <div className={styles.links}>
              <a data-ga-cta="echoes_controls_play" href={play}>ゲームを始める <Arrow /></a>
              <a data-ga-cta="echoes_controls_character" href={`${play}?view=character`}>星装の間を開く <Arrow /></a>
              <a data-ga-cta="echoes_controls_guide" href={`${repo}/blob/main/PLAY.md`}>操作ガイド <Arrow /></a>
            </div>
          </div>
        </section>
        <footer className={styles.links}>
          <a data-ga-cta="echoes_footer_home" href="/">azuret.me</a>
          <a data-ga-cta="echoes_footer_credits" href={`${repo}/blob/main/ASSET_LICENSES.md`}>素材の出典</a>
          <a data-ga-cta="echoes_footer_license" href="/echoes/play/NOTICE.txt">ライセンス</a>
        </footer>
      </div>
    </main>
  )
}
