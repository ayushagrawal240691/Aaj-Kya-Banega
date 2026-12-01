import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const sampleFamily = fileURLToPath(new URL('../data/sample-family.json', import.meta.url))
const privateFamily = fileURLToPath(new URL('../data/private/my-family.json', import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  // Your real family (data/private/, never saved by Git) is only used by `npm run dev`
  // on your own computer. Builds (`npm run build`, and anything put online) always use
  // the made-up sample family, so real health details can't end up in a built file.
  const useRealFamily = command === 'serve' && existsSync(privateFamily)

  return {
    // Where the app lives on the website. GitHub Pages serves it at /Aaj-Kya-Banega/,
    // so the deploy workflow sets BASE_PATH; on your computer it's just /.
    base: process.env.BASE_PATH ?? '/',
    plugins: [react()],
    // Lets the screen know whether it may offer "create my family from my private file".
    define: { __HAS_REAL_FAMILY__: JSON.stringify(useRealFamily) },
    resolve: {
      alias: { '@family': useRealFamily ? privateFamily : sampleFamily },
    },
    // The data files live in ../data, outside app/, so let the dev server read them.
    server: { fs: { allow: ['..'] } },
  }
})
