# Spec: Autenticação e RBAC

## Objetivo
Definir o fluxo de login e controle de acesso para os 3 perfis do sistema: visitante (sem login), `content_admin`, `financial_manager` (mais `super_admin`, acesso total).

## Fluxo de login
- Login local: e-mail + senha, JWT de acesso (15 min) + refresh token (httpOnly cookie, 7 dias).
- Login Google OAuth: alternativa ao login local. O `role` **não** vem do Google — todo usuário novo via OAuth entra sem role atribuído (ou role `pending`) até um `super_admin` promovê-lo manualmente.
- Refresh token rotacionado a cada uso (rotation), revogado em `RefreshToken.revoked = true` no logout.

## RBAC
| Role | Acesso |
|---|---|
| (sem login) | `apps/site` — leitura pública |
| `content_admin` | `apps/admin`, módulo `content` completo. **Sem acesso** a `apps/admin/src/modules/financeiro` |
| `financial_manager` | `apps/admin`, módulo `financeiro` completo (import + lançamento manual + CRUD + relatórios). Acesso de leitura opcional a `content` (a definir se necessário) |
| `super_admin` | Acesso total, incluindo gestão de usuários/roles |

## Critérios de aceite
- [x] Rota financeira sem token → `401` — `financeiro.routes.spec.ts`
- [x] Rota financeira com token de `content_admin` → `403` — `financeiro.routes.spec.ts`
- [x] Rota financeira com token de `financial_manager` → `200` — `financeiro.routes.spec.ts`
- [x] Front: `content_admin` não vê o item de menu "Financeiro", nem o bundle da rota é baixado — `dashboard-layout.tsx` (`canSeeFinanceiro`) esconde o item, `router.tsx` usa `React.lazy` + `RoleGuard` com return antecipado, então o `import()` do chunk nunca é avaliado para quem não tem o role
- [x] Refresh token expirado ou revogado força novo login, sem loop de erro silencioso — `refresh-session.routes.spec.ts`
- [x] Usuário novo via Google OAuth não acessa nenhum módulo restrito até ter role atribuído — coberto em `financeiro.routes.spec.ts` (token com `role: null`, o mesmo caso de uma conta OAuth nova — ver `auth.entities.ts`)

Testes de integração em `apps/api/src/modules/financeiro/presentation/routes/financeiro.routes.spec.ts` e
`apps/api/src/modules/auth/presentation/routes/refresh-session.routes.spec.ts`, usando
`apps/api/src/test-utils/build-test-app.ts` (Fastify real + `app.inject()` + repositórios fake em memória,
sem Postgres/Redis).
