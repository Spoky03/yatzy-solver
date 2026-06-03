import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RulesProvider } from '@/context/RulesContext'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RulesProvider>
      <App />
    </RulesProvider>
  </StrictMode>,
)
