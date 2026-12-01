import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The repo is served from https://<user>.github.io/WorkCalender/
export default defineConfig({
  base: '/WorkCalender/',
  plugins: [react(), tailwindcss()],
})
