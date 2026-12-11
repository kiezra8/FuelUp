import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import 'leaflet/dist/leaflet.css'
import './index.css'
import App from './App'
import { installAudioUnlock } from './lib/notify'

registerSW({ immediate: true })
installAudioUnlock()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// Keep the logo splash up until the first screen's pictures have loaded (or failed and fallen back),
// so nobody sees half-loaded or broken images. Never longer than 4 seconds.
function hideSplashWhenReady() {
  const splash = document.getElementById('splash')
  if (!splash) return
  const started = performance.now()
  const hide = () => {
    splash.classList.add('hide')
    setTimeout(() => splash.remove(), 400)
  }
  const check = () => {
    const pending = [...document.querySelectorAll('#root img')].filter((img) => !img.complete)
    if (pending.length === 0 || performance.now() - started > 4000) {
      // Wait one more frame so fallbacks swapped in by onError have painted.
      requestAnimationFrame(() => requestAnimationFrame(hide))
    } else {
      setTimeout(check, 100)
    }
  }
  // Give React a moment to render the first screen before checking its images.
  setTimeout(check, 150)
}
hideSplashWhenReady()
