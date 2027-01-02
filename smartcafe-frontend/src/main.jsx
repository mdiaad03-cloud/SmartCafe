import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { installChunkReload } from './utils/chunkReload.js'
import { isFramed } from './utils/frameGuard.js'

if (isFramed()) {
  // Framed by another page: offer only a way out, so no button of the app can be click-jacked.
  const link = document.createElement('a')
  link.textContent = 'افتح Smart Cafe في صفحة لوحدها / Open Smart Cafe in its own page'
  link.target = '_blank'
  link.rel = 'noopener'
  link.href = location.href
  document.getElementById('root').replaceChildren(link)
} else {
  installChunkReload()

  // Added here, not in index.html, so it does not block the first paint and needs no inline script.
  const fonts = document.createElement('link')
  fonts.rel = 'stylesheet'
  fonts.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&family=Cairo:wght@400;500;600;700;800&display=swap'
  document.head.append(fonts)

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
