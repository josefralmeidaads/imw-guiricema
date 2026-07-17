import type { Page } from '@playwright/test'

/** Credenciais de seed (ver apps/api/src/database/seeds/seed.ts) — só ambiente local. */
export const SEED_USERS = {
  superAdmin: {
    email: 'jose.almeida@imwguiricema.com.br',
    password: 'dev12345',
  },
  contentAdmin: { email: 'conteudo@imwguiricema.org.br', password: 'dev12345' },
  financialManager: {
    email: 'tesouraria@imwguiricema.org.br',
    password: 'dev12345',
  },
  userMusic: { email: 'midia@imwguiricema.org.br', password: 'dev12345' },
  contentAdminLouvor: {
    email: 'louvor@imwguiricema.org.br',
    password: 'dev12345',
  },
} as const

export async function login(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/login')
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForURL('/')
}
