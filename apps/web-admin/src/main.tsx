import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@/styles/index.css'
import { App } from '@/app/App'
import { Proveedores } from '@/app/Proveedores'
import { aplicarTema, leerTema } from '@/shared/tema'

aplicarTema(leerTema())
registerSW({ immediate: true })

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Falta el elemento #root en index.html')

createRoot(raiz).render(
  <StrictMode>
    <BrowserRouter>
      <Proveedores>
        <App />
      </Proveedores>
    </BrowserRouter>
  </StrictMode>,
)
