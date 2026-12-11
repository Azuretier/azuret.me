import type { Metadata } from 'next'
import { siteIdentity } from '../../config/siteConfig'
import styles from './exhibition.module.css'

const title = '幻日 — PARHELION'
const description = '光の核を囲む60枚のガラスの羽根が、音楽とともにほどけ、再び集まる。視点を動かして鑑賞できる54秒の3D作品。'
const url = 'https://azuret.me/parhelion'
const image = 'https://azuret.me/art/parhelion.jpg'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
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
        <p>音に合わせて、光の周りを巡る60枚の羽根が水滴にほどけ、赤い日食をかたどります。</p>
        <p>「音ありで再生」を押すと、約54秒の作品がループします。ドラッグで回転し、ホイールやピンチで拡大・縮小できます。一時停止中も視点を動かせます。</p>
        <dl>
          <dt>音楽</dt>
          <dd><a href="https://suno.com/song/825e8f1d-a38a-4f6d-81cb-ff6512ffd2fe" target="_blank" rel="noreferrer">幻日 — PARHELION / Suno</a></dd>
          <dt>着想</dt>
          <dd><a href="https://x.com/studio_yebisu/status/2131483626630271359/video/1" target="_blank" rel="noreferrer">StudioYebisu の映像</a></dd>
          <dt>描画</dt>
          <dd>Three.js / WebGL 2</dd>
        </dl>
        <a href="/art/parhelion.html">作品だけを開く</a>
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
