import type { Metadata, Viewport } from 'next'
import Image from 'next/image'
import { siteIdentity } from '../../config/siteConfig'
import Film from './Film'
import Opening from './Opening'
import { windows } from './release'
import styles from './skyweft.module.css'

const title = '空織り — SKYWEFT'
const description = '天塩の干潟で、天蓋獣オルネアに挑む。最大4人で遊べる一人称の協力レイド「空織り — SKYWEFT」のWindows版ダウンロード、戦技映像、戦闘リプレイ、ランキング。'
const url = 'https://azuret.me/skyweft'
const image = 'https://azuret.me/art/skyweft.jpg'
const rankings = 'https://skyweft-raids.vercel.app/'

export const metadata: Metadata = {
  title: `${title} | ${siteIdentity.name}`,
  description,
  icons: { icon: '/art/skyweft/mark.svg' },
  alternates: { canonical: url },
  openGraph: {
    title, description, url, type: 'website', siteName: siteIdentity.name, locale: 'ja_JP',
    images: [{ url: image, width: 900, height: 400, alt: '天塩の干潟で天蓋獣オルネアに弓を引く' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export const viewport: Viewport = { themeColor: '#061326' }

function ExternalArrow() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 16 16 4M5 4h11v11" />
    </svg>
  )
}

export default function SkyweftPage() {
  return (
    <main lang="ja" className={styles.page}>
      <Opening>
        <header className={styles.hero}>
          <Image className={styles.scene} src="/art/skyweft/skyweft.webp" alt="" priority fill unoptimized />
          <nav className={styles.nav} aria-label="関連サイト">
            <a href="/" data-ga-cta="skyweft_home">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M17 10H3m6-6-6 6 6 6" />
              </svg>
              azuret.me
            </a>
            <a href={rankings} target="_blank" rel="noopener" data-ga-cta="skyweft_ranking">
              レイドランキング <ExternalArrow />
            </a>
          </nav>
          <div className={styles.intro}>
            <div className={styles.crest}>
              <Image src="/art/skyweft/mark.svg" alt="" width={48} height={44} unoptimized />
            </div>
            <h1 className={styles.title}>空織り<span lang="en">SKYWEFT</span></h1>
            <p>天塩の干潟で、天蓋獣オルネアに挑む。<br />ひとりでも、仲間とでも。最大4人の協力レイド。</p>
          </div>
        </header>

        <section className={styles.gallery} aria-label="ふたつの視点で見る戦い">
          <Film />
          <a className={styles.card} data-ga-cta="skyweft_replay"
            href={`${rankings}?demo=1&watch=1&view=wide`} target="_blank" rel="noopener">
            <Image className={styles.still} src="/art/skyweft/raid.jpg" alt="" fill unoptimized />
            <span className={styles.symbol}>
              <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="14" cy="14" r="4" /><path d="M9 19c-4-1-7-3-7-5 0-3 5-6 12-6s12 3 12 6-5 6-12 6m3-3-3 3 3 3" />
              </svg>
            </span>
            <span className={styles.caption}>
              <strong>戦闘リプレイ</strong>
              <span>視点を切り替えて、4人の動きを追う</span>
            </span>
            <span className={styles.corner}><ExternalArrow /></span>
          </a>
        </section>
      </Opening>

      <div className={styles.release}>
        <a className={styles.download} href="/skyweft/download" download={windows.file}
          data-ga-cta="skyweft_download" aria-describedby="windows-info">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
          </svg>
          Windows版をダウンロード
        </a>
        <div className={styles.build}>
          <span id="windows-info">v{windows.version} · x64 · ZIP 約{Math.round(windows.bytes / 1e6)} MB</span>
          <a href="#start" data-ga-cta="skyweft_guide">起動方法</a>
        </div>
      </div>

      <section id="start" className={styles.guide} aria-labelledby="start-title">
        <h2 id="start-title">Windows版の起動方法</h2>
        <ol>
          <li>ダウンロードしたZIPを右クリックし、「すべて展開」を選びます。</li>
          <li>展開した <b>Skyweft</b> フォルダーを開き、<b>Skyweft.exe</b> を起動します。</li>
          <li>「通常」から「出撃」を選ぶと、AIの仲間3人とすぐに戦えます。</li>
        </ol>
        <p>操作や技の説明は同梱の「遊び方.html」にあります。実行ファイルは未署名のため、Windowsで発行元の確認が表示される場合があります。</p>
        <details>
          <summary>ダウンロードファイルの確認用 SHA-256</summary>
          <code>{windows.sha256}</code>
        </details>
      </section>
    </main>
  )
}
