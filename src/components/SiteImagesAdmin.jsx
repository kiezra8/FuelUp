import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, errText } from '../lib/supabase'
import { DEFAULT_IMAGES, deleteSiteImageRows, refreshSiteImages, uploadSiteImage } from '../lib/siteImages'
import { Loader } from './RequireAuth'
import { ArrowLeftIcon, ArrowRightIcon } from './Icons'

const CARDS = [
  { slot: 'order', label: 'Order card', hint: 'Shown on the “Order” card on the home page.' },
  { slot: 'track', label: 'Track delivery card', hint: 'Shown on the “Track delivery” card.' },
  { slot: 'directions', label: 'Directions & Live Location card', hint: 'Shown on the wide Directions card. A wide picture works best.' },
]

/** Admin → Images: change the carousel photos and the home-page card pictures. */
export default function SiteImagesAdmin() {
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('site_images').select('*').order('position').order('created_at')
    if (e) setError(errText(e))
    setRows(data || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const run = async (key, fn, done) => {
    setBusy(key)
    setError('')
    setMsg('')
    try {
      await fn()
      if (done) setMsg(done)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy('')
      await load()
      refreshSiteImages()
    }
  }

  if (rows === null) return <Loader />

  const carousel = rows.filter((r) => r.slot === 'carousel')

  const addSlides = (files) =>
    run('carousel-add', async () => {
      let pos = carousel.reduce((m, r) => Math.max(m, r.position), -1)
      for (const file of files) {
        const { url, path } = await uploadSiteImage('carousel', file)
        pos += 1
        const { error: e } = await supabase.from('site_images').insert({ slot: 'carousel', image_url: url, storage_path: path, position: pos })
        if (e) throw e
      }
    }, files.length > 1 ? `${files.length} photos added to the carousel.` : 'Photo added to the carousel.')

  const move = (i, dir) =>
    run(`move-${i}`, async () => {
      const a = carousel[i]
      const b = carousel[i + dir]
      if (!a || !b) return
      // Give every slide a clean position, then swap the two.
      const order = carousel.map((r) => r.id)
      ;[order[i], order[i + dir]] = [order[i + dir], order[i]]
      for (let p = 0; p < order.length; p += 1) {
        const { error: e } = await supabase.from('site_images').update({ position: p }).eq('id', order[p])
        if (e) throw e
      }
    })

  const removeSlide = (row) => {
    if (carousel.length === 1 && !window.confirm('This is the last photo. The carousel will go back to the built-in photos. Continue?')) return
    if (carousel.length > 1 && !window.confirm('Remove this photo from the carousel?')) return
    run(`del-${row.id}`, () => deleteSiteImageRows([row]), 'Photo removed.')
  }

  const replaceCard = (slot, file) =>
    run(slot, async () => {
      const old = rows.filter((r) => r.slot === slot)
      const { url, path } = await uploadSiteImage(slot, file)
      const { error: e } = await supabase.from('site_images').insert({ slot, image_url: url, storage_path: path })
      if (e) throw e
      await deleteSiteImageRows(old)
    }, 'Picture updated.')

  const resetCard = (slot) => {
    if (!window.confirm('Go back to the built-in picture?')) return
    run(slot, () => deleteSiteImageRows(rows.filter((r) => r.slot === slot)), 'Back to the built-in picture.')
  }

  return (
    <div className="stack">
      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert success">{msg}</div>}

      <div className="card stack">
        <div className="row-between">
          <h3>Carousel photos</h3>
          <span className="pill">{carousel.length || DEFAULT_IMAGES.carousel.length} photos</span>
        </div>
        <p className="muted small">They slide every 5 seconds on the home page, in this order. Upright (portrait) or square photos fit best. Max 5 MB each.</p>

        {carousel.length === 0 && <p className="muted small">Showing the built-in photos. Add your own below.</p>}
        <div className="img-grid">
          {carousel.map((r, i) => (
            <div key={r.id} className="img-tile">
              <img src={r.image_url} alt={`Carousel photo ${i + 1}`} />
              <span className="img-num">{i + 1}</span>
              <div className="img-actions">
                <button className="btn small" disabled={i === 0 || !!busy} onClick={() => move(i, -1)} aria-label="Move earlier"><ArrowLeftIcon width={16} height={16} /></button>
                <button className="btn small" disabled={i === carousel.length - 1 || !!busy} onClick={() => move(i, 1)} aria-label="Move later"><ArrowRightIcon width={16} height={16} /></button>
                <button className="btn small ghost danger" disabled={!!busy} onClick={() => removeSlide(r)}>
                  {busy === `del-${r.id}` ? '…' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <FilePick
          label={busy === 'carousel-add' ? 'Uploading…' : 'Add photos'}
          multiple
          disabled={!!busy}
          onFiles={addSlides}
          primary
        />
      </div>

      {CARDS.map(({ slot, label, hint }) => {
        const row = rows.filter((r) => r.slot === slot).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
        const src = row?.image_url || DEFAULT_IMAGES[slot]
        return (
          <div key={slot} className="card stack">
            <div className="row-between">
              <h3>{label}</h3>
              <span className="pill">{row ? 'Custom' : 'Built-in'}</span>
            </div>
            <p className="muted small">{hint}</p>
            <img className={`img-preview ${slot === 'directions' ? 'wide' : ''}`} src={src} alt={label} />
            <div className="btn-row tight">
              <FilePick
                label={busy === slot ? 'Uploading…' : 'Change picture'}
                disabled={!!busy}
                onFiles={(files) => replaceCard(slot, files[0])}
                primary
              />
              {row && (
                <button className="btn ghost" disabled={!!busy} onClick={() => resetCard(slot)}>Use built-in</button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function FilePick({ label, onFiles, multiple = false, disabled, primary }) {
  const ref = useRef(null)
  return (
    <>
      <button type="button" className={`btn ${primary ? 'primary' : ''}`} disabled={disabled} onClick={() => ref.current?.click()}>
        {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files || [])
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
    </>
  )
}
