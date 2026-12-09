import { useEffect } from 'react'

const SITE = 'Fuel Up'
const DEFAULT_DESC =
  'Order petrol, diesel and gas delivered to your car, motorcycle, home or business with Fuel Up — track your fuel delivery live on the map and chat with support.'

// Public pages: unique titles and descriptions for Google. Anything not listed is private (noindex).
const PUBLIC = {
  '/': {
    title: 'Fuel Up — Fuel Delivery to Your Car, Motorcycle & Home',
    description: DEFAULT_DESC,
  },
  '/orders': {
    title: `Order Fuel Delivery Online | ${SITE}`,
    description: 'Order petrol or diesel in minutes — for your car, motorcycle, generator, home or business. Pay on delivery and track your order live.',
  },
  '/tracking': {
    title: `Track Your Fuel Delivery Live | ${SITE}`,
    description: 'Follow your fuel delivery on the map in real time, from the moment a Fuel Agent picks it up until it reaches you.',
  },
  '/directions': {
    title: `Free GPS Directions & Live Location Sharing | ${SITE}`,
    description: 'Free GPS directions and live location sharing. Find your way, share where you are, and see the people you trust on the map.',
  },
  '/become-agent': {
    title: `Become a Fuel Delivery Agent | ${SITE}`,
    description: 'Earn money delivering fuel. Apply to become a Fuel Up delivery agent today.',
  },
}

const PRIVATE_TITLES = {
  '/signin': 'Sign in',
  '/account': 'My account',
  '/chat': 'Chat',
  '/admin': 'Admin dashboard',
  '/agent': 'Agent dashboard',
}

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Keeps the page title, description, canonical link and robots rules in step with the current route. */
export function useRouteSeo(pathname) {
  useEffect(() => {
    const page = PUBLIC[pathname]
    const base = pathname.startsWith('/tracking/') ? '/tracking' : pathname
    const title = page ? page.title : `${PRIVATE_TITLES[base] || 'Fuel Up'} | ${SITE}`
    const description = page ? page.description : DEFAULT_DESC

    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'robots', page ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')

    const canonical = document.head.querySelector('link[rel="canonical"]')
    if (canonical && page) {
      const origin = new URL(canonical.href).origin
      const url = origin + (pathname === '/' ? '/' : pathname)
      canonical.href = url
      setMeta('property', 'og:url', url)
    }
  }, [pathname])
}
