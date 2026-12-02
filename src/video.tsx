import { createRoot } from 'react-dom/client'
import { PageVideo } from './components/PageVideo'
import './index.css'

const segment = window.location.pathname.split('/')[2] ?? ''
let jeton = ''
try {
  jeton = decodeURIComponent(segment)
} catch {
  // Un lien mal formé conserve le bouton et l’avertissement.
}
createRoot(document.getElementById('root')!).render(<PageVideo jeton={jeton} />)
