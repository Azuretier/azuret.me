import type { Metadata } from 'next'
import { siteIdentity } from '../../config/siteConfig'
import styles from './exhibition.module.css'

const title = '幻日 — PARHELION'
const description = '光の核を囲む60枚のガラスの羽根。弦の刻みや低音に合わせて、水滴の軌道、赤い日食へと姿を変える54秒の3D作品。'
const url = 'https://azuret.me/parhelion'
const image = 'https://azuret.me/art/parhelion.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: { type: 'image/svg+xml', url: 'data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%2032%2032%27%3E%3Ccircle%20fill=%27%230a1c30%27%20stroke=%27%23feb978%27%20stroke-width=%273%27%20cx=%2716%27%20cy=%2716%27%20r=%2714%27/%3E%3Ccircle%20fill=%27%23fffac5%27%20cx=%2716%27%20cy=%2716%27%20r=%276%27/%3E%3C/svg%3E' } },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 960, height: 540, alt: '青いガラスの羽根と黄金色の光球' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export default function ParhelionPage() {
  return (
    <main className={styles.gallery} lang="ja">
      <header className={styles.header}>
        <a className={styles.home} href="/" aria-label="azuret.me ホームへ">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
          <span>{siteIdentity.name}</span>
        </a>
        <h1 className={styles.title}>
          <span>幻日</span><span lang="en">Parhelion</span>
        </h1>
        <div className={styles.tools}>
          <time dateTime="PT54S">00:54</time>
          <button type="button" popoverTarget="about-parhelion" aria-label="作品情報と操作方法" title="作品情報と操作方法">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5m0-9v.5" />
            </svg>
          </button>
        </div>
      </header>
      <section id="about-parhelion" popover="auto" className={styles.panel} aria-label="作品情報">
        <div className={styles.panelHead}>
          <h2>{title}</h2>
          <button type="button" popoverTarget="about-parhelion" popoverTargetAction="hide" aria-label="閉じる">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <p>最初の32音がガラスの羽根を一枚ずつ照らします。低音が途切れると、今度は水滴の上を金色の光が巡ります。</p>
        <p>約54秒で一周します。3D版は一時停止中もドラッグで回転、ホイールやピンチで拡大・縮小できます。</p>
        <dl>
          <dt>音楽</dt>
          <dd><a href="https://suno.com/song/825e8f1d-a38a-4f6d-81cb-ff6512ffd2fe" target="_blank" rel="noreferrer">幻日 — PARHELION / Suno</a></dd>
          <dt>着想</dt>
          <dd><a href="https://x.com/studio_yebisu/status/2131483626630271359/video/1" target="_blank" rel="noreferrer">StudioYebisu の映像</a></dd>
          <dt>描画</dt>
          <dd>Three.js / WebGL 2</dd>
          <dt>操作</dt>
          <dd>再生前も再生中も、金色のバーか ↑ ↓ で音量調整<br />M で消音・解除、Space で再生・一時停止<br />R で視点を戻す</dd>
        </dl>
        <div className={styles.editions}>
          <a href="/art/parhelion.html">作品だけを開く</a>
          <a href="/art/parhelion.html#film">映像版で観る</a>
        </div>
      </section>
      <iframe
        title={title}
        className={styles.player}
        src="/art/parhelion.html"
        allowFullScreen
      />
    </main>
  )
}
