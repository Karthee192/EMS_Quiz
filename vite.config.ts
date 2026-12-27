import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// localStorage and BroadcastChannel are scoped to host + port. The port is fixed
// so saved scores are always found again, and so the two windows can never end up
// on different ports. If 5173 is busy, startup fails loudly instead of moving.
const server = { host: 'localhost', port: 5173, strictPort: true }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server,
  preview: server,
})
