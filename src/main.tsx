import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './view/style.css'
import { App } from './view/App'
import { Broken } from './view/Broken'
import { takeAlong } from './view/offline.ts'
import { typeset } from './view/typo.ts'

typeset()
takeAlong()
createRoot(document.getElementById('root')!).render(
  <Broken>
    <App />
  </Broken>,
)
