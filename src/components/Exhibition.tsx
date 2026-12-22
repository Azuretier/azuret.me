import type { ReactNode } from 'react'
import { siteIdentity } from '../config/siteConfig'
import ArtworkFrame, { type Artwork } from './ArtworkFrame'
import styles from './exhibition.module.css'

interface ExhibitionProps {
  slug: Exclude<Artwork, 'aeris'>
  title: string
  duration?: number
  heading?: ReactNode
  children: ReactNode
  editions?: ReactNode
}

function PlaybackTime({ duration }: { duration: number }) {
  const minutes = String(Math.floor(duration / 60)).padStart(2, '0')
  const seconds = String(duration % 60).padStart(2, '0')
  return <time dateTime={`PT${duration}S`}>{minutes}:{seconds}</time>
}

export default function Exhibition({ slug, title, duration, heading, children, editions }: ExhibitionProps) {
  const src = `/art/${slug}.html`
  const infoId = `about-${slug}`
  const ctaPrefix = slug.replace(/-/g, '_')

  return (
    <main className={styles.gallery} lang="ja">
      <header className={styles.header}>
        <a data-ga-cta={`${ctaPrefix}_home`} className={styles.home} href="/" aria-label="azuret.me ホームへ">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
          <span>{siteIdentity.name}</span>
        </a>
        <h1 className={styles.title}>
          {heading ?? title}
        </h1>
        <div className={styles.tools}>
          {duration !== undefined && <PlaybackTime duration={duration} />}
          <button data-ga-cta={`${ctaPrefix}_info`} type="button" popoverTarget={infoId} aria-label="作品情報と操作方法" title="作品情報と操作方法">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5m0-9v.5" />
            </svg>
          </button>
        </div>
      </header>
      <section id={infoId} popover="auto" className={styles.panel} aria-label="作品情報">
        <div className={styles.panelHead}>
          <h2>{title}</h2>
          <button type="button" popoverTarget={infoId} popoverTargetAction="hide" aria-label="閉じる">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {children}
        <div className={styles.editions}>
          <a data-ga-cta={`${ctaPrefix}_open`} href={src}>作品だけを開く</a>
          {editions}
        </div>
      </section>
      <ArtworkFrame
        artwork={slug}
        title={title}
        className={styles.player}
      />
    </main>
  )
}
