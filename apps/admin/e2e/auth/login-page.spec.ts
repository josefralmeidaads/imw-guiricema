import { expect, test } from '@playwright/test'

import { login, SEED_USERS } from '../helpers/auth'

test.describe('Login', () => {
  test('fundo escuro/glass renderiza e o texto do título é legível', async ({
    page,
  }) => {
    await page.goto('/login')
    await page.waitForSelector('text=IMW Guiricema')
    await page.screenshot({ path: 'e2e/screenshots/login-page.png' })

    const bg = await page
      .locator('div.bg-neutral-950')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    // bg-neutral-950 é quase preto (rgb baixo em todos os canais).
    const [r, g, b] = bg.match(/\d+/g)!.map(Number)
    expect(r).toBeLessThan(30)
    expect(g).toBeLessThan(30)
    expect(b).toBeLessThan(30)

    const titleColor = await page
      .getByText('IMW Guiricema')
      .evaluate((el) => getComputedStyle(el).color)
    const [tr, tg, tb] = titleColor.match(/\d+/g)!.map(Number)
    // Texto precisa ser claro (branco) sobre o fundo escuro — não escuro sobre escuro.
    expect(tr).toBeGreaterThan(200)
    expect(tg).toBeGreaterThan(200)
    expect(tb).toBeGreaterThan(200)
  })

  test('login com credenciais válidas redireciona pro dashboard', async ({
    page,
  }) => {
    await login(page, SEED_USERS.superAdmin.email, SEED_USERS.superAdmin.password)
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()
  })
})
