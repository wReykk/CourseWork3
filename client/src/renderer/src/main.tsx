import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/onest/400.css'
import '@fontsource/onest/500.css'
import '@fontsource/onest/600.css'
import '@fontsource/onest/700.css'
import { createServices } from './store/services'
import { App } from './ui/App'
import './ui/theme.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('#root is missing in index.html')
}
const services = createServices()
createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>
)
