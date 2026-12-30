import { createRoot } from 'react-dom/client'
import { DOC_CSS } from './render'
import './styles.css'
import { App } from './ui/app'

const s = document.createElement('style'); s.textContent = DOC_CSS; document.head.appendChild(s)
createRoot(document.getElementById('root')!).render(<App />)
