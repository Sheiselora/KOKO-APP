import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Expose the `NEXT_PUBLIC_*` Supabase keys (as specified) alongside Vite's
  // own `VITE_*` prefix so `import.meta.env.NEXT_PUBLIC_SUPABASE_URL` works.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: {
    host: true,
    port: 5173,
  },
})
