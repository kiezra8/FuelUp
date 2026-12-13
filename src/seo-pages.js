// Single source of truth for search-engine text. Used by the app (src/lib/seo.js) and by the build
// (vite.config.js), which writes a ready-made HTML page per public route plus sitemap.xml and robots.txt.

export const SITE_URL = 'https://fuelupp.app'
export const SITE_NAME = 'Fuel Up'

// Public support e-mail shown on the Privacy and Delete-account pages (Google Play needs a way to reach you).
// Put the same address you use as the developer contact in Google Play Console, e.g. 'support@fuelupp.app'.
export const CONTACT_EMAIL = ''
export const POLICY_DATE = '13 December 2026'

export const DEFAULT_DESCRIPTION =
  'Fuel Up delivers petrol, diesel and gas to your car, motorcycle, home or business in Kampala, Uganda. Order online, track your fuel delivery live on the map and chat with support.'

// Public, indexable pages. `name` is used for breadcrumbs, `h1`/`intro` for the text Google reads before the app loads.
export const PUBLIC_PAGES = {
  '/': {
    name: 'Home',
    title: 'Fuel Up — Fuel Delivery in Kampala to Your Car, Motorcycle & Home',
    description: DEFAULT_DESCRIPTION,
    h1: 'Fuel delivery in Kampala — to your car, motorcycle and home',
    intro:
      'Ran out of fuel or have no time for the station? Order petrol, diesel or gas on Fuel Up and a Fuel Agent brings it to you. Follow your delivery live on the map, chat with support, and pay on delivery.',
    priority: '1.0',
    changefreq: 'weekly',
  },
  '/orders': {
    name: 'Order fuel',
    title: 'Order Fuel Delivery Online in Kampala | Fuel Up',
    description:
      'Order petrol, diesel or gas in minutes — for your car, motorcycle, generator, home or business. Drop a pin, pay on delivery and track your order live.',
    h1: 'Order fuel delivery online',
    intro:
      'Choose what needs fuel, pick petrol, diesel or gas, set the quantity and drop a pin on the map. A Fuel Agent delivers to your exact location and you pay on delivery.',
    priority: '0.9',
    changefreq: 'weekly',
  },
  '/tracking': {
    name: 'Track delivery',
    title: 'Track Your Fuel Delivery Live on the Map | Fuel Up',
    description:
      'Follow your Fuel Up delivery in real time — see where your Fuel Agent is on the map from pickup until they arrive.',
    h1: 'Track your fuel delivery live',
    intro: 'See your Fuel Agent moving on the map in real time, with their status updated from assigned to on the way to arrived.',
    priority: '0.7',
    changefreq: 'monthly',
  },
  '/directions': {
    name: 'Directions & Live Location',
    title: 'Free GPS Directions & Live Location Sharing | Fuel Up',
    description:
      'Free GPS directions and live location sharing — no account needed. Search a place, get a route from where you are, and share your live location with people you trust.',
    h1: 'Free GPS directions and live location sharing',
    intro:
      'Search any place in Kampala and get directions from your current location, free and without signing in. Share your live location with friends and family who use Fuel Up.',
    priority: '0.8',
    changefreq: 'monthly',
  },
  '/fuel-prices': {
    name: 'Fuel prices',
    title: 'Fuel Prices Today in Kampala — Petrol, Diesel & Gas | Fuel Up',
    description:
      "Today's Fuel Up prices for petrol, diesel, kerosene and cooking gas (LPG) delivered in Kampala, with delivery fees shown up front.",
    h1: 'Fuel prices today in Kampala',
    intro:
      'See current Fuel Up prices for petrol, diesel, kerosene and cooking gas delivered to you in Kampala. The full total, including delivery, is shown before you order.',
    priority: '0.9',
    changefreq: 'daily',
  },
  '/how-it-works': {
    name: 'How it works',
    title: 'How Fuel Delivery Works — Order, Track & Pay on Delivery | Fuel Up',
    description:
      'How Fuel Up fuel delivery works in Kampala: choose your fuel, drop your pin, track your Fuel Agent live and pay with cash, Mobile Money or card on delivery.',
    h1: 'How Fuel Up fuel delivery works',
    intro:
      'Choose your fuel, drop a pin where you are, track your Fuel Agent live on the map and pay on delivery with cash, Mobile Money or card. Answers to common questions are below.',
    priority: '0.8',
    changefreq: 'monthly',
  },
  '/become-agent': {
    name: 'Become a Fuel Agent',
    title: 'Become a Fuel Delivery Agent — Earn With Fuel Up',
    description: 'Earn money delivering fuel in Kampala. Apply to become a Fuel Up delivery agent today.',
    h1: 'Become a Fuel Up delivery agent',
    intro: 'Have a motorcycle and know Kampala? Apply to deliver fuel with Fuel Up and earn on every delivery.',
    priority: '0.6',
    changefreq: 'monthly',
  },
  '/privacy': {
    name: 'Privacy Policy',
    title: 'Privacy Policy | Fuel Up',
    description: 'How Fuel Up collects, uses and protects your information, including location, orders and messages, and how to delete your data.',
    h1: 'Fuel Up Privacy Policy',
    intro: 'What information Fuel Up collects, why we collect it, who we share it with, and how you can delete your account and data.',
    priority: '0.3',
    changefreq: 'yearly',
  },
  '/delete-account': {
    name: 'Delete your account',
    title: 'Delete Your Fuel Up Account | Fuel Up',
    description: 'How to delete your Fuel Up account and all its data — profile, orders, messages and locations — from the app or the website.',
    h1: 'Delete your Fuel Up account',
    intro: 'Sign in, open your Account page and tap Delete my account. Your profile, orders, messages and shared locations are permanently deleted.',
    priority: '0.3',
    changefreq: 'yearly',
  },
}

// Shown on /how-it-works and sent to Google as FAQ structured data. Keep answers true to what the app does.
export const FAQ = [
  ['What fuel can I order?', 'Petrol, diesel, kerosene and cooking gas (LPG). Current prices are on the Fuel prices page.'],
  ['Where does Fuel Up deliver?', 'Fuel Up delivers in and around Kampala, Uganda. Drop a pin on the map and we bring fuel to that exact spot.'],
  ['What can I get fuel delivered for?', 'Cars, motorcycles, home use, generators and other needs such as businesses and machines.'],
  ['How do I pay?', 'You pay on delivery with cash, Mobile Money or card. The full total, including the delivery fee, is shown before you order.'],
  ['Can I track my delivery?', 'Yes. Once a Fuel Agent is assigned you can follow them live on the map until they arrive, and you get a notification at each step.'],
  ['Can I cancel an order?', 'Yes, you can cancel from the Orders page while it is still waiting for an agent or has just been assigned.'],
  ['Do I need an account?', 'You need a free account to order fuel so we can contact you and keep you updated. GPS directions and live location work without one.'],
  ['How can I become a Fuel Agent?', 'Fill in the application on the Become a Fuel Agent page and our team will contact you.'],
]

// Not for search engines (also kept out by robots.txt).
export const PRIVATE_PREFIXES = ['/admin', '/agent', '/account', '/chat', '/signin', '/tracking/']
