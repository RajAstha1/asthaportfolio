import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The 3D scene is lazy-imported in Home.tsx, so three/r3f land in their own async chunk.
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900 },
})
