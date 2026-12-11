import { useEffect } from 'react'
import { DEFAULT_DESCRIPTION, PUBLIC_PAGES, SITE_NAME, SITE_URL } from '../seo-pages'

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
    const page = PUBLIC_PAGES[pathname]
    const base = pathname.startsWith('/tracking/') ? '/tracking' : pathname
    const title = page ? page.title : `${PRIVATE_TITLES[base] || SITE_NAME} | ${SITE_NAME}`
    const description = page ? page.description : DEFAULT_DESCRIPTION

    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'robots', page ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')

    if (page) {
      const url = SITE_URL + pathname
      let canonical = document.head.querySelector('link[rel="canonical"]')
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.appendChild(canonical)
      }
      canonical.href = url
      setMeta('property', 'og:url', url)
    }
  }, [pathname])
}
