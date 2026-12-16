import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'illustrations',
              test: /[\\/]src[\\/](Nightscape|PlatformArt|EquipmentArt|Glyph|NetworkMap)\.tsx$/,
            },
            { name: 'districts', test: /[\\/]src[\\/](catalog|letters|echoes|memories)\.ts$/ },
            {
              name: 'soundscape',
              test: /[\\/]src[\\/](synth|score|fx|ambience|carrier|sound|soundEvents)\.ts$/,
            },
            { name: 'glyphs', test: /node_modules[\\/]lucide-react[\\/]/ },
            { name: 'simulation', test: /[\\/]src[\\/](game|serverFilters|batch|dispatch)\.ts$/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
})
