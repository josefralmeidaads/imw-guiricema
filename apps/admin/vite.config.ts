import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // host: true expõe o dev server na rede local (não só localhost) — permite
  // abrir o admin em outro dispositivo (ex. celular) na mesma Wi-Fi via
  // http://<IP-da-máquina>:5174. Só afeta `vite dev`, não `vite build`.
  // port: 5174 fixo (em vez do 5173 default, que colide com apps/site) —
  // sem isso, quando os dois dev servers sobem juntos o Vite empurra um dos
  // dois pra uma porta aleatória, e o `baseURL` fixo do playwright.config.ts
  // acaba batendo no app errado (ver E2E que testou o site achando que era
  // o admin).
  server: {
    host: true,
    port: 5174,
    strictPort: true,
  },
})
