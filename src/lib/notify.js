// Loud alert sound (generated with Web Audio, no file needed) + system notification + vibration.

let ctx = null

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  return ctx
}

/** Browsers only allow sound after the user has touched the page once — unlock on first interaction. */
export function installAudioUnlock() {
  const unlock = () => {
    const c = getCtx()
    if (c && c.state === 'suspended') c.resume()
    // Play a silent buffer (needed on iOS).
    if (c) {
      const b = c.createBuffer(1, 1, 22050)
      const s = c.createBufferSource()
      s.buffer = b
      s.connect(c.destination)
      s.start(0)
    }
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    window.removeEventListener('touchstart', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  window.addEventListener('touchstart', unlock)
}

/** A loud, attention-grabbing ring (about 1.5 s). kind: 'message' | 'order' */
export function playAlert(kind = 'message') {
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') c.resume()
  const master = c.createGain()
  master.gain.value = 1.0
  const comp = c.createDynamicsCompressor()
  master.connect(comp)
  comp.connect(c.destination)

  const notes =
    kind === 'order'
      ? [880, 1175, 880, 1175, 880, 1175]
      : [1046, 1318, 1568, 1046, 1318, 1568]
  const start = c.currentTime + 0.02
  notes.forEach((freq, i) => {
    const t = start + i * 0.22
    for (const type of ['square', 'sawtooth']) {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = type
      o.frequency.setValueAtTime(freq, t)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      o.connect(g)
      g.connect(master)
      o.start(t)
      o.stop(t + 0.21)
    }
  })
  if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 300])
}

export function notificationsSupported() {
  return 'Notification' in window
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission
  }
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/** Show a system notification (works with the app in the background / another tab). */
export async function showSystemNotification(title, body, url = '/') {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-64x64.png',
    tag: `fuelup-${Date.now()}`,
    renotify: true,
    requireInteraction: false,
    vibrate: [300, 120, 300, 120, 300],
    data: { url },
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.()
    if (reg) {
      await reg.showNotification(title, options)
      return
    }
  } catch {
    /* fall back below */
  }
  try {
    const n = new Notification(title, options)
    n.onclick = () => {
      window.focus()
      window.location.assign(url)
    }
  } catch {
    /* some mobile browsers only allow SW notifications */
  }
}

/** In-app notification banner (rendered by <Toaster />). */
export function showToast({ title, body = '', url = null, kind = 'message', quiet = false }) {
  window.dispatchEvent(new CustomEvent('fuelup-toast', { detail: { title, body, url, kind, quiet } }))
}

/** Sound + vibration + in-app banner + system notification together. */
export function alertUser({ title, body, url, kind = 'message' }) {
  playAlert(kind)
  showToast({ title, body, url, kind })
  showSystemNotification(title, body, url)
}

/**
 * Ask signed-in users for notification permission on their first tap
 * (browsers only show the permission prompt after a user gesture).
 */
export function askNotificationPermissionOnFirstTap() {
  if (!notificationsSupported() || Notification.permission !== 'default') return () => {}
  const ask = () => {
    cleanup()
    requestNotificationPermission()
  }
  const cleanup = () => {
    window.removeEventListener('pointerdown', ask)
    window.removeEventListener('keydown', ask)
  }
  window.addEventListener('pointerdown', ask, { once: true })
  window.addEventListener('keydown', ask, { once: true })
  return cleanup
}
