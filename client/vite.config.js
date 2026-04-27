import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  sserver: {
  port: 5173,
  host: '0.0.0.0',   // ← allows external access
  proxy: {
    '/token': 'http://localhost:3001',
  }
}
  }
)
