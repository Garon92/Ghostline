import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { offline } from './tools/offline/seal.ts'

export default defineConfig({
  // Relative paths: the published game lives in a subfolder.
  base: './',
  plugins: [react(), offline()],
  build: {
    // three.js alone is bigger than the default limit. It loads on demand, after the first screen.
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'sound', test: /[\\/]src[\\/]audio[\\/]/ },
            { name: 'rules', test: /[\\/]src[\\/](core|world)[\\/]/ },
          ],
        },
      },
    },
  },
})
