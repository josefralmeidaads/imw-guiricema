import { expect, test } from '@playwright/test'

import { login, SEED_USERS } from '../helpers/auth'

/**
 * RBAC do menu — mesma regra de dashboard-layout.tsx (ver
 * .claude/skills/rbac-guard-checklist): item "Financeiro" nunca aparece no
 * DOM pra content_admin, "Usuários" só aparece pra super_admin. Login real
 * por teste — storageState reutilizado NÃO funciona neste app (refresh
 * token rotaciona a cada uso, ver auth-context.tsx).
 *
 * Locators escopados a `nav` (o sidebar, ver `sidebar-nav.tsx`): desde a
 * Fase 5 (5/5) do redesign, a Home ("/") também renderiza cards de "Atalhos"
 * com os MESMOS `href`s dos itens do sidebar (mesma condição de role, ver
 * `dashboard-home-page.tsx`) — um `a[href="..."]` sem escopo passa a
 * resolver 2 elementos (violação de strict mode do Playwright). Isso é uma
 * mudança de seletor legítima (o comportamento de RBAC em si é idêntico nos
 * dois lugares), não uma regressão.
 */
test.describe('RBAC — visibilidade do menu por perfil', () => {
  test('content_admin não vê Financeiro, Usuários nem Louvor (isolado de Mídia), mas vê Escalações — Mídia', async ({
    page,
  }) => {
    await login(
      page,
      SEED_USERS.contentAdmin.email,
      SEED_USERS.contentAdmin.password,
    )
    await expect(page.locator('nav a[href="/conteudo"]')).toBeVisible()
    await expect(page.locator('nav a[href="/financeiro"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/midia"]')).toBeVisible()
    // Isolamento explícito entre gestores de Mídia e Louvor (ver
    // specs/escalacoes-louvor-rodizio.md, sidebar-nav.tsx canSeeLouvor) —
    // content_admin (Mídia) nunca vê o submenu de Louvor.
    await expect(page.locator('nav a[href="/escalacoes/louvor"]')).toHaveCount(0)
    // Agenda IA (ver specs/agenda-whatsapp-ia-eventos.md, sidebar-nav.tsx
    // canSeeAgendaIa) — mesmo grupo de role de Conteúdo.
    await expect(page.locator('nav a[href="/agenda-ia"]')).toBeVisible()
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
    await expect(page.locator('nav a[href="/financeiro"]')).toBeVisible()
    await expect(page.locator('nav a[href="/conteudo"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/midia"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/louvor"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/agenda-ia"]')).toHaveCount(0)
    await page.screenshot({
      path: 'e2e/screenshots/menu-financial-manager.png',
    })
  })

  test('content_admin_louvor não vê Financeiro, Usuários nem Mídia (isolado do gestor de Mídia), mas vê Escalações — Louvor', async ({
    page,
  }) => {
    await login(
      page,
      SEED_USERS.contentAdminLouvor.email,
      SEED_USERS.contentAdminLouvor.password,
    )
    await expect(page.locator('nav a[href="/conteudo"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/financeiro"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/midia"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/louvor"]')).toBeVisible()
    await expect(page.locator('nav a[href="/agenda-ia"]')).toHaveCount(0)
    await page.screenshot({ path: 'e2e/screenshots/menu-content-admin-louvor.png' })
  })

  test('super_admin vê todos os itens do menu, incluindo Escalações', async ({
    page,
  }) => {
    await login(page, SEED_USERS.superAdmin.email, SEED_USERS.superAdmin.password)
    await expect(page.locator('nav a[href="/conteudo"]')).toBeVisible()
    await expect(page.locator('nav a[href="/financeiro"]')).toBeVisible()
    await expect(page.locator('nav a[href="/usuarios"]')).toBeVisible()
    await expect(page.locator('nav a[href="/escalacoes/midia"]')).toBeVisible()
    await expect(page.locator('nav a[href="/escalacoes/louvor"]')).toBeVisible()
    await expect(page.locator('nav a[href="/agenda-ia"]')).toBeVisible()
    await page.screenshot({ path: 'e2e/screenshots/menu-super-admin.png' })
  })

  test('user_music só vê Escalações — Mídia (menor privilégio do sistema, isolado de Louvor)', async ({
    page,
  }) => {
    await login(page, SEED_USERS.userMusic.email, SEED_USERS.userMusic.password)
    await expect(page.locator('nav a[href="/conteudo"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/financeiro"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/usuarios"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/escalacoes/midia"]')).toBeVisible()
    // user_music é role de Mídia — nunca vê o submenu de Louvor (mesmo
    // isolamento de content_admin, ver comentário acima).
    await expect(page.locator('nav a[href="/escalacoes/louvor"]')).toHaveCount(0)
    await expect(page.locator('nav a[href="/agenda-ia"]')).toHaveCount(0)
    await page.screenshot({ path: 'e2e/screenshots/menu-user-music.png' })
  })
})
