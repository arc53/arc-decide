import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import App from './App'

let dark = matchMedia('(prefers-color-scheme: dark)').matches
try {
  dark = (localStorage.getItem('arc-decide-theme') ?? (dark ? 'dark' : 'light')) === 'dark'
} catch {
  /* Storage disabled. */
}
document.documentElement.dataset.theme = dark ? 'dark' : 'light'
createRoot(document.getElementById('root')!).render(<App />)
