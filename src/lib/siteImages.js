import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** Built-in pictures, used until the admin uploads their own (or if the database can't be reached). */
export const DEFAULT_IMAGES = {
  carousel: ['/images/slide1.jpg', '/images/slide2.jpg'],
  order: '/images/order.jpg',
  track: '/images/track.jpg',
  directions: '/images/directions-bg.svg',
}

export const BUCKET = 'site-images'
const CACHE_KEY = 'fuelup-site-images-v1'

function toImages(rows) {
  const bySlot = (slot) =>
    rows.filter((r) => r.slot === slot).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
  const latest = (slot) => {
    const list = rows.filter((r) => r.slot === slot).sort((a, b) => b.created_at.localeCompare(a.created_at))
    return list[0]?.image_url || DEFAULT_IMAGES[slot]
  }
  const carousel = bySlot('carousel').map((r) => r.image_url)
  return {
    carousel: carousel.length ? carousel : DEFAULT_IMAGES.carousel,
    order: latest('order'),
    track: latest('track'),
    directions: latest('directions'),
  }
}

function readCache() {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY))
    if (v && Array.isArray(v.carousel) && v.carousel.length) return v
  } catch {
    /* ignore */
  }
  return DEFAULT_IMAGES
}

let current = readCache()
const listeners = new Set()
let started = false

export async function refreshSiteImages() {
  const { data, error } = await supabase.from('site_images').select('*')
  if (error) return current // table not set up yet → keep built-in/cached pictures
  current = toImages(data || [])
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(current))
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(current))
  return current
}

function start() {
  if (started) return
  started = true
  refreshSiteImages()
  // Changes by the admin show up for everyone straight away.
  supabase
    .channel('site-images-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'site_images' }, () => refreshSiteImages())
    .subscribe()
}

/** Current home-page pictures: { carousel: [url…], order, track, directions }. */
export function useSiteImages() {
  const [images, setImages] = useState(current)
  useEffect(() => {
    listeners.add(setImages)
    start()
    setImages(current)
    return () => listeners.delete(setImages)
  }, [])
  return images
}

/** Upload a picture to the public bucket; returns { url, path }. Admins only (enforced by the database). */
export async function uploadSiteImage(slot, file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG or WebP).')
  if (file.size > 5 * 1024 * 1024) throw new Error('That picture is over 5 MB. Please choose a smaller one.')
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const path = `${slot}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, path }
}

/** Delete site_images rows and their uploaded files (built-in pictures have no file). */
export async function deleteSiteImageRows(rows) {
  if (!rows.length) return
  const paths = rows.map((r) => r.storage_path).filter(Boolean)
  const { error } = await supabase.from('site_images').delete().in('id', rows.map((r) => r.id))
  if (error) throw error
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
}
