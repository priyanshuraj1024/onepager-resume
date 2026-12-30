import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Relative base, so the same build works on GitHub Pages, any subfolder, or a plain web server.
export default defineConfig({ base: './', plugins: [react()], build: { target: 'es2022', chunkSizeWarningLimit: 1500 } })
