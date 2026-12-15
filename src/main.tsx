import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/barlow-condensed/600.css'
import './style.css'
import './console.css'
import { App } from './App'
import './station.css'
import './live.css'
import './audio.css'

createRoot(document.getElementById('root')!).render(<App />)
