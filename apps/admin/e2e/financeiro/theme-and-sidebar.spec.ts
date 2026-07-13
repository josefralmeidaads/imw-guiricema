import { expect, test } from '@playwright/test'

import { login, SEED_USERS } from '../helpers/auth'

test.describe('Financeiro — tema dark/light e sidebar', () => {
  test.beforeEach(async ({ page }) => {
    // Login real por teste — storageState reutilizado NÃO funciona neste
    // app (refresh token rotaciona a cada uso, reuso é tratado como token
    // roubado e revoga a sessão, ver auth-context.tsx). Começa sem
    // preferência de tema salva, pra garantir que o estado inicial é sempre
    // light (nunca depende do que o teste anterior deixou).
    await page.goto('/login')
    await page.evaluate(() => window.localStorage.clear())
    await login(page, SEED_USERS.superAdmin.email, SEED_USERS.superAdmin.password)
    await page.goto('/financeiro')
    await page.waitForSelector('text=Visão geral')
  })

  test('tema padrão é light (fundo branco/claro, sem classe dark no html)', async ({
    page,
  }) => {
    const hasDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    )
    expect(hasDark).toBe(false)

    await page.screenshot({
      path: 'e2e/screenshots/financeiro-light.png',
      fullPage: true,
    })

    const headerBg = await page
      .locator('header')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    const [r, g, b] = headerBg.match(/\d+/g)!.map(Number)
    // apps/admin tailwind.config: surface = #FFFFFF
    expect(r).toBeGreaterThan(240)
    expect(g).toBeGreaterThan(240)
    expect(b).toBeGreaterThan(240)
  })

  test('toggle de tema deixa tudo escuro/limpo, sem card/texto quebrado', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /ativar tema escuro/i }).click()

    const hasDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    )
    expect(hasDark).toBe(true)

    await page.screenshot({
      path: 'e2e/screenshots/financeiro-dark.png',
      fullPage: true,
    })

    const headerBg = await page
      .locator('header')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    const [r, g, b] = headerBg.match(/\d+/g)!.map(Number)
    // Fase 3 do redesign: o header migrou de `dark:bg-zinc-900` literal para o
    // token `bg-surface`, que no dark resolve para slate-900 (15 23 42) — o
    // valor recalibrado na Fase 2. Continua bem escuro; o canal azul (42) é
    // ligeiramente mais alto que o do zinc-900 (27) porque slate é levemente
    // azulado (daí o limite de 50 no B, ainda claramente escuro).
    expect(r).toBeLessThan(40)
    expect(g).toBeLessThan(40)
    expect(b).toBeLessThan(50)

    // Nenhum card com fundo claro sobrando (bug já visto: bg-white sem dark:).
    const paleCards = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('main .rounded-xl'))
      return cards.filter((card) => {
        const bg = getComputedStyle(card).backgroundColor
        const match = bg.match(/\d+/g)
        if (!match) return false
        const [cr, cg, cb] = match.map(Number)
        return cr > 200 && cg > 200 && cb > 200
      }).length
    })
    expect(paleCards).toBe(0)

    // Título de algum card precisa estar claro (não escuro sobre escuro).
    const cardTitle = page.locator('main h1, main h3').first()
    if (await cardTitle.count()) {
      const color = await cardTitle.evaluate((el) => getComputedStyle(el).color)
      const [tr, tg, tb] = color.match(/\d+/g)!.map(Number)
      expect(tr + tg + tb).toBeGreaterThan(400) // claro o suficiente pra ler
    }

    // Reverte pra light e confirma persistência via localStorage.
    await page.getByRole('button', { name: /ativar tema claro/i }).click()
    const stored = await page.evaluate(() =>
      window.localStorage.getItem('imw-admin-theme'),
    )
    expect(stored).toBe('light')
  })

  test('tema persiste após reload da página', async ({ page }) => {
    await page.getByRole('button', { name: /ativar tema escuro/i }).click()
    await page.reload()
    await page.waitForSelector('text=Visão geral')
    const hasDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    )
    expect(hasDark).toBe(true)
  })

  test('sidebar colapsa e expande com animação, sem quebrar RBAC', async ({
    page,
  }) => {
    const sidebar = page.locator('aside')
    const expandedBox = await sidebar.boundingBox()
    expect(expandedBox?.width).toBeGreaterThan(200)

    await page.getByRole('button', { name: /recolher menu/i }).click()
    // Aguarda a transição de 300ms terminar.
    await page.waitForTimeout(400)
    const collapsedBox = await sidebar.boundingBox()
    expect(collapsedBox?.width).toBeLessThan(100)

    await page.screenshot({ path: 'e2e/screenshots/sidebar-collapsed.png' })

    // super_admin vê todos os itens, mesmo colapsado (ícones continuam no DOM).
    await expect(page.locator('a[href="/financeiro"]')).toBeAttached()
    await expect(page.locator('a[href="/usuarios"]')).toBeAttached()

    await page.getByRole('button', { name: /expandir menu/i }).click()
    await page.waitForTimeout(400)
    const reExpandedBox = await sidebar.boundingBox()
    expect(reExpandedBox?.width).toBeGreaterThan(200)
  })
})
