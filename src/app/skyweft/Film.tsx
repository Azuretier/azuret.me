'use client'

import Image from 'next/image'
import { useRef } from 'react'
import styles from './skyweft.module.css'

const film = '/art/skyweft/skills.mp4'

export default function Film() {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  return (
    <>
      <a href={film} className={styles.card} data-ga-cta="skyweft_film" aria-haspopup="dialog"
        onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return
          event.preventDefault()
          dialog.current.showModal()
          // Leave the native controls available if the browser blocks playback.
          video.current?.play().catch(() => {})
        }}>
        <Image className={styles.still} src="/art/skyweft.jpg" alt="" fill unoptimized />
        <span className={styles.symbol}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 3.8a.8.8 0 0 1 1.2-.7l13 8.2a.8.8 0 0 1 0 1.4l-13 8.2a.8.8 0 0 1-1.2-.7Z" />
          </svg>
        </span>
        <span className={styles.caption}>
          <strong>戦技映像</strong>
          <span>一人称で見る、武器ごとの間合いと一撃</span>
        </span>
        <span className={styles.corner}>1:05</span>
      </a>
      <dialog ref={dialog} className={styles.theater} aria-label="空織り 戦技映像"
        onClose={() => video.current?.pause()}
        onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
        <div className={styles.screen}>
          <button type="button" data-ga-cta="skyweft_film_close" aria-label="映像を閉じる" onClick={() => dialog.current?.close()}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M5 5l14 14M5 19 19 5" />
            </svg>
          </button>
          <video ref={video} src={film} controls playsInline preload="none" aria-label="戦技集。弓や刀などで天蓋獣に挑む戦闘シーン" />
        </div>
      </dialog>
    </>
  )
}
