import { expect, test } from '@playwright/test'

import { login, SEED_USERS } from '../helpers/auth'

/**
 * RBAC do menu — mesma regra de dashboard-layout.tsx (ver
 * .claude/skills/rbac-guard-checklist): item "Financeiro" nunca aparece no
 * DOM pra content_admin, "Usuários" só aparece pra super_admin. Login real
 * por teste — storageState reutilizado NÃO funciona neste app (refresh
 * token rotaciona a cada uso, ver auth-context.tsx).
 */
test.describe('RBAC — visibilidade do menu por perfil', () => {
  test('content_admin não vê Financeiro nem Usuários, mas vê Escalações', async ({
    page,
  }) => {
    await login(
      page,
      SEED_USERS.contentAdmin.email,
      SEED_USERS.contentAdmin.password,
    )
    await expect(page.locator('a[href="/conteudo"]')).toBeVisible()
    await expect(page.locator('a[href="/financeiro"]')).toHaveCount(0)
    await expect(page.locator('a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('a[href="/escalacoes/midia"]')).toBeVisible()
    await expect(page.locator('a[href="/escalacoes/louvor"]')).toBeVisible()
    await page.screenshot({ path: 'e2e/screenshots/menu-content-admin.png' })
  })

  test('financial_manager vê Financeiro mas não Conteúdo, Usuários nem Escalações', async ({
    page,
  }) => {
    await login(
      page,
      SEED_USERS.financialManager.email,
      SEED_USERS.financialManager.password,
    )
    await expect(page.locator('a[href="/financeiro"]')).toBeVisible()
    await expect(page.locator('a[href="/conteudo"]')).toHaveCount(0)
    await expect(page.locator('a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('a[href="/escalacoes/midia"]')).toHaveCount(0)
    await expect(page.locator('a[href="/escalacoes/louvor"]')).toHaveCount(0)
    await page.screenshot({
      path: 'e2e/screenshots/menu-financial-manager.png',
    })
  })

  test('super_admin vê todos os itens do menu, incluindo Escalações', async ({
    page,
  }) => {
    await login(page, SEED_USERS.superAdmin.email, SEED_USERS.superAdmin.password)
    await expect(page.locator('a[href="/conteudo"]')).toBeVisible()
    await expect(page.locator('a[href="/financeiro"]')).toBeVisible()
    await expect(page.locator('a[href="/usuarios"]')).toBeVisible()
    await expect(page.locator('a[href="/escalacoes/midia"]')).toBeVisible()
    await expect(page.locator('a[href="/escalacoes/louvor"]')).toBeVisible()
    await page.screenshot({ path: 'e2e/screenshots/menu-super-admin.png' })
  })

  test('user_music só vê Escalações — menor privilégio do sistema', async ({
    page,
  }) => {
    await login(page, SEED_USERS.userMusic.email, SEED_USERS.userMusic.password)
    await expect(page.locator('a[href="/conteudo"]')).toHaveCount(0)
    await expect(page.locator('a[href="/financeiro"]')).toHaveCount(0)
    await expect(page.locator('a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('a[href="/escalacoes/midia"]')).toBeVisible()
    await expect(page.locator('a[href="/escalacoes/louvor"]')).toBeVisible()
    await page.screenshot({ path: 'e2e/screenshots/menu-user-music.png' })
  })
})
