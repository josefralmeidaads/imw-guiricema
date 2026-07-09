import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // host: true expõe o dev server na rede local (não só localhost) — permite
  // abrir o site em outro dispositivo (ex. celular) na mesma Wi-Fi via
  // http://<IP-da-máquina>:5173. Só afeta `vite dev`, não `vite build`.
  server: {
    host: true,
  },
})
