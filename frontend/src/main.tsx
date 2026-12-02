import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './app/App'
import './styles.css'
import './responsive.css'
import './sidebar.css'
import './pages/new-pages.css'
import './pages/editor.css'
import './pages/about.css'
import './pages/chat.css'

// apply saved theme before first paint to avoid a flash
const saved = localStorage.getItem('theme')
if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
