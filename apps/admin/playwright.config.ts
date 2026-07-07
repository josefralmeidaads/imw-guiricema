import { execSync } from 'node:child_process'

import { defineConfig, devices } from '@playwright/test'

/**
 * `--start-maximized` sozinho não é confiável no Windows (o Chromium abre
 * num tamanho fixo pequeno, ignorando a flag) — detecta a resolução real da
 * tela primária e força `--window-size`/`--window-position` explícitos, que
 * é o que de fato funciona. Fallback 1920x1080 fora do Windows ou se a
 * detecção falhar.
 */
function getScreenSize(): { width: number; height: number } {
  try {
    if (process.platform === 'win32') {
      const out = execSync(
        'powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; $s=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; Write-Output ($s.Width.ToString() + \'x\' + $s.Height.ToString())"',
      )
        .toString()
        .trim()
      const [width, height] = out.split('x').map(Number)
      if (width && height) return { width, height }
    }
  } catch {
    // Detecção falhou — cai no fallback abaixo.
  }
  return { width: 1920, height: 1080 }
}

const screen = getScreenSize()

/**
 * Config real de E2E do apps/admin (ver .agents/skills/playwright-e2e —
 * reescrita para este projeto, o conteúdo anterior era boilerplate de
 * scaffold de outro projeto/template, nunca customizado pro IMW Guiricema).
 *
 * `headless: false` + janela do tamanho real da tela + `viewport: null`:
 * pedido explícito do usuário — testes sempre visíveis, sempre ocupando a
 * tela inteira (não headless, não com viewport fixo pequeno).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    headless: false,
    viewport: null,
    launchOptions: {
      args: [
        '--start-maximized',
        '--window-position=0,0',
        `--window-size=${screen.width},${screen.height}`,
      ],
    },
    screenshot: 'on',
    video: 'on',
    trace: 'retain-on-failure',
  },
  // `retries: 1`: login real por teste (ver e2e/helpers/auth.ts — storageState
  // reutilizado entre testes NÃO funciona aqui, o refresh token é rotacionado
  // a cada uso e reuso é tratado como token roubado, ver auth-context.tsx),
  // então cada teste faz uma request de rede real pro backend; um retry
  // absorve flakes ocasionais de timing sem mascarar bug real (teste que
  // falha 2x seguidas ainda quebra o run).
  retries: 1,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
