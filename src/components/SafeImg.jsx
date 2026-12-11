import { useState } from 'react'

/**
 * <img> that never shows a broken-image icon: if `src` fails it switches to `fallback`,
 * and if that fails too it hides itself (the card's soft background shows instead).
 */
export default function SafeImg({ src, fallback, alt = '', ...rest }) {
  const [failed, setFailed] = useState({ src: null, level: 0 })
  const level = failed.src === src ? failed.level : 0 // reset when the picture changes
  const current = level === 0 ? src : level === 1 && fallback && fallback !== src ? fallback : null
  if (!current) return null
  return <img {...rest} src={current} alt={alt} onError={() => setFailed({ src, level: level + 1 })} />
}
