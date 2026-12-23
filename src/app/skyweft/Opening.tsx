'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './skyweft.module.css'

export default function Opening({ children }: { children: ReactNode }) {
  const opening = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = document.documentElement
    const panel = opening.current!

    // Measure at the width available before the download added a scrollbar.
    // Retain the native gutter when the original page already needed one.
    function matchOriginalWidth() {
      root.classList.add(styles.noGutter)
      if (panel.offsetHeight > root.clientHeight) root.classList.remove(styles.noGutter)
    }

    matchOriginalWidth()
    window.addEventListener('resize', matchOriginalWidth)
    document.fonts.addEventListener('loadingdone', matchOriginalWidth)
    return () => {
      window.removeEventListener('resize', matchOriginalWidth)
      document.fonts.removeEventListener('loadingdone', matchOriginalWidth)
      root.classList.remove(styles.noGutter)
    }
  }, [])

  return <div ref={opening} className={styles.showcase}>{children}</div>
}
