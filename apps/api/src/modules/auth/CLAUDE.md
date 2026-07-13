# apps/api/src/modules/auth — Autenticação + gestão de usuários (backend)

Três responsabilidades distintas dentro do mesmo módulo:
- **Sessão/login**: `login`, `google-login`, `refresh-session`, `logout`, `register-user` — RBAC não se
  aplica aqui (rotas públicas ou de sessão), quem mexe é qualquer agente geral.
- **Login biométrico (WebAuthn/Passkeys)**: `webauthn/*` — mais um método de login, coexiste com os
  dois acima, nunca os substitui. Escopo do subagent `webauthn-specialist` — ver
  `specs/webauthn-biometric-login.md` e a skill `webauthn-passkeys`.
- **Gestão de usuários (admin)**: `create-user`, `update-user-role`, `update-user-profile`,
  `update-user-password`, `delete-user` (soft), `hard-delete-user` (completo), `reactivate-user`,
  `list-users` — todas atrás de `requireRole('super_admin')` exclusivamente
  (`user-management.routes.ts`). Escopo do subagent `users-specialist`.

## Dois níveis de exclusão — nunca confundir
| | `isActive: false` (soft, "Excluir") | `deletedAt` preenchido ("Remover por completo") |
|---|---|---|
| Reversível? | Sim, via `PATCH .../reactivate` | Não, nunca |
| Aparece em `GET /admin/users`? | Sim, com badge "Inativo" | Não, nunca mais |
| PII apagado? | Não | Sim (exceto `name` se `role` era `financial_manager`/`super_admin`) |
| Linha removida do banco? | Não | Não (nunca — ver motivo de integridade referencial abaixo) |

Ver `specs/exclusao-usuario-admin.md` (soft) e `specs/exclusao-completa-usuario.md` (completo). A linha do
usuário **nunca** é fisicamente removida em nenhum dos dois casos: `schedule_assignment.user_id` e
`financial_audit_log.user_id` referenciam `user.id` sem `ON DELETE CASCADE` — um `DELETE FROM "user"`
quebraria a constraint ou exigiria apagar histórico auditável junto (inaceitável, ver
`apps/api/src/modules/financeiro/CLAUDE.md`). "Remover por completo" = apagar PII + marcar `deletedAt`,
nunca `DELETE`.

## Regra do nome na exclusão completa
`HardDeleteUserUseCase` preserva `name` **só** se `target.role` era `financial_manager` ou `super_admin`
no momento da exclusão (tipo com acesso ao financeiro) — qualquer outro role tem `name` também apagado.
Ver a skill `exclusao-completa-usuario` antes de tocar nesse use case ou em qualquer outro fluxo de exclusão
irreversível no projeto.

## Troca de senha administrativa
`UpdateUserPasswordUseCase` (`PATCH /admin/users/:id/password`) — só para a conta de **outra** pessoa
(`targetUserId === actingUserId` → 400, mesmo guard de `DeleteUserUseCase`). Não existe fluxo de troca da
própria senha em nenhum lugar do sistema — não inventar um aqui "por completude"; é uma lacuna maior, fora
de escopo desta capacidade.

## `UserDirectoryPort` — usado por outros módulos
`escalacoes` consome `UserDirectoryPort` (não `UserRepository` diretamente) para achar contato
(`findContactsByIds`) e, agora, saber se um usuário foi removido por completo — nunca expor
`/admin/users` (super_admin-only) para módulos que não têm esse RBAC (`content_admin` mexe em Escalações
sem nunca ter acesso à gestão de usuários).
