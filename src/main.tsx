import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './auth'
import { UIProvider } from './components/ui'
import App from './App'
import './index.css'
import { capturarInstalacao } from './lib/instalar'
import { capturarErrosGlobais } from './lib/erros'
import Falha from './components/Falha'

capturarInstalacao()
capturarErrosGlobais()

// Quando sai versão nova, o service worker assume e a página recarrega uma vez
if ('serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller
  let recarregou = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinha && !recarregou) { recarregou = true; location.reload() }
  })
}

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 20_000, refetchOnWindowFocus: true, retry: 1 } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <AuthProvider>
          <UIProvider>
            <Falha>
              <App />
            </Falha>
          </UIProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
