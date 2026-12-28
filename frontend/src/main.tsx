import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { SpringPortal } from './SpringPortal.jsx'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('The app root element is missing')

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Talentra offline mode could not be enabled', error)
    })
  })
}

createRoot(rootElement).render(
  <StrictMode>
    {import.meta.env.VITE_PORTAL_MODE === 'spring' ? <SpringPortal /> : <App />}
  </StrictMode>,
)
