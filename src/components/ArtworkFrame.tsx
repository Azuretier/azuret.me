'use client'

import { useEffect, useRef, type ComponentProps } from 'react'
import { recordAction } from '../lib/behavior'

export type Artwork = 'aeris' | 'archive' | 'parhelion' | 'sea' | 'tidal-glass'
type FrameProps = Pick<ComponentProps<'iframe'>, 'title' | 'className' | 'style' | 'allow'> & {
  artwork: Artwork
}

// Each signal is a fixed UI state in one of the bundled works. Observe only
// these attributes, never text, form values, keys, coordinates or save data.
function observeArtwork(doc: Document, artwork: Artwork, report: (name: string) => void) {
  const prefix = `art_${artwork.replace(/-/g, '_')}_`
  const observers: MutationObserver[] = []
  function watch(selector: string, attribute: string, state: string, milestone: string) {
    const element = doc.querySelector(selector)
    if (!element) return
    const observer = new MutationObserver(check)
    function check() {
      if (!element?.matches(state)) return
      observer.disconnect()
      report(prefix + milestone)
    }
    observer.observe(element, { attributeFilter: [attribute] })
    observers.push(observer)
    check()
  }

  switch (artwork) {
    case 'aeris':
      watch('#loading', 'hidden', '[hidden]', 'ready')
      watch('body', 'class', '.playing', 'start')
      watch('#fallen', 'hidden', ':not([hidden])', 'fallen')
      break
    case 'parhelion':
      watch('body', 'data-mode', '[data-mode]', 'ready')
      watch('#launch', 'hidden', '[hidden]', 'launch')
      break
    case 'sea':
      watch('body', 'class', ':not(.preparing)', 'ready')
      watch('body', 'class', '.watching', 'movie')
      watch('body', 'class', '.performing', 'concert')
      break
    case 'tidal-glass':
      watch('#cover', 'class', '.ready', 'ready')
      break
    case 'archive':
      if (doc.querySelector('nav button')) report(prefix + 'ready')
      break
  }

  function firstInteraction(event: Event) {
    const target = event.target as Element | null
    if (!event.isTrusted || !target?.closest?.('button:enabled, canvas')) return
    stopListening()
    report(prefix + 'interact')
  }
  function stopListening() {
    doc.removeEventListener('pointerdown', firstInteraction, true)
    doc.removeEventListener('click', firstInteraction, true)
  }
  // Pointer input on a canvas, or a button activated by keyboard or pointer.
  doc.addEventListener('pointerdown', firstInteraction, { capture: true, passive: true })
  doc.addEventListener('click', firstInteraction, true)
  return () => {
    stopListening()
    observers.forEach(observer => observer.disconnect())
  }
}

export default function ArtworkFrame({ artwork, ...props }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const sent = useRef(new Set<string>())
  const src = `/art/${artwork}.html`

  useEffect(() => {
    const iframe = frame.current
    if (!iframe) return
    let detach: (() => void) | undefined
    function connect() {
      detach?.()
      const doc = iframe?.contentDocument
      if (!doc || doc.readyState !== 'complete' || doc.location.pathname !== src) return
      detach = observeArtwork(doc, artwork, name => {
        // One event per milestone per mount, even on resume or Strict Mode replay.
        if (sent.current.has(name)) return
        sent.current.add(name)
        recordAction(name)
      })
    }
    iframe.addEventListener('load', connect)
    connect() // The static document may already have loaded before hydration.
    return () => {
      iframe.removeEventListener('load', connect)
      detach?.()
    }
  }, [artwork, src])

  return <iframe {...props} ref={frame} src={src} allowFullScreen />
}
