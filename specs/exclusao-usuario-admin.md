# Spec: Exclusão de usuário pelo super_admin

## Objetivo
`UsersPage` (`apps/admin/src/modules/users`) hoje só permite aprovar cadastro pendente e trocar
role — exclusão foi explicitamente marcada fora de escopo em
`specs/cadastro-usuario-google-oauth.md" ("Exclusão/desativação de usuário pela UsersPage"). Esta
spec fecha essa lacuna: `super_admin` passa a poder remover o acesso de qualquer usuário ao sistema.

## Decisão: soft delete via `isActive`, nunca remoção física da linha
Dois motivos, os dois já estabelecidos no schema/código atual, não é uma escolha nova de filosofia:

1. **Integridade referencial**: `schedule_assignment.user_id` (`CreateScheduleAssignmentTable`) e
   `financial_audit_log.user_id` (`CreateCoreTables`) referenciam `user.id` **sem** `ON DELETE
   CASCADE` — um `DELETE FROM "user"` para qualquer pessoa com histórico de escala ou lançamento
   financeiro quebraria a constraint (erro 500 cru, ou exigiria apagar histórico auditável junto,
   inaceitável).
2. **Campo já existe e já é respeitado**: `User.isActive` já existe na entidade e já é checado por
   `LoginUseCase`, `GoogleLoginUseCase` e `RefreshSessionUseCase` (usuário com `isActive: false` não
   consegue logar nem renovar sessão) — só nunca foi setado por nenhum caso de uso ainda. "Excluir"
   nesta spec = finalmente ligar esse fio: `isActive: false`. Mesma filosofia do soft delete já
   documentado no financeiro (`apps/api/src/modules/financeiro/CLAUDE.md`, "Excluir é sempre soft
   delete... é dado que precisa ficar auditável mesmo 'excluído'") — aqui o "dado auditável" é o
   próprio histórico de quem fez o quê (`FinancialAuditLog.userId`, `ScheduleAssignment.userId`).

## Efeitos da exclusão
- `isActive` → `false`.
- Todos os refresh tokens do usuário são revogados (`RefreshTokenRepository.revokeAllForUser`,
  método que já existe, usado hoje só por `RefreshSessionUseCase` em cenário de reuso de token) —
  força logout em qualquer dispositivo já logado.
- Access token de curta duração já emitido antes da exclusão continua válido até expirar
  naturalmente (mesma janela de tolerância que já existe em todo o resto da autenticação do
  projeto — não é uma regressão nova, não justifica checar `isActive` em toda requisição
  autenticada só por causa desta feature).
- Linha do usuário nunca é removida — permanece com nome/e-mail/histórico intactos, só não
  consegue mais acessar o sistema. Aparece na `UsersPage` com um badge "Inativo".

## Guards de domínio (mesma camada/estilo de `UpdateUserRoleUseCase`)
- `super_admin` não pode excluir a própria conta (`targetUserId === actingUserId` → 400).
- Bloqueia excluir o **último `super_admin` ativo** do sistema — sem essa checagem o sistema
  poderia ficar sem nenhum administrador capaz de reverter nada (`LastSuperAdminError`, 400).
- Excluir um usuário que já está `isActive: false` é idempotente — não é erro, só não faz nada de
  novo (evita corrida de duplo-clique).

## Reversibilidade (adição pequena e deliberada, não pedida explicitamente mas de custo ~zero)
Um super_admin sem forma de desfazer uma exclusão acidental é um risco desproporcional ao ganho de
não ter a rota — adicionar `PATCH /admin/users/:id/reactivate` (mesmo RBAC, seta `isActive: true`)
junto com a exclusão. Front mostra "Reativar" no lugar de "Excluir" para usuários já inativos.

## Backend (`apps/api/src/modules/auth`)
- `domain/repositories/auth.repository.ts` — `UserRepository` ganha `setActive(id: string, isActive: boolean): Promise<User>`.
- `infrastructure/typeorm/user.typeorm-repository.ts` — implementa `setActive` (mesmo padrão de `updateRole`/`updateProfile`: `update` + `findOne` + `NotFoundError` se sumiu).
- `application/use-cases/delete-user.use-case.ts` — `DeleteUserUseCase` (nome "Delete" segue a convenção do financeiro, mesmo sendo soft — ver `DeleteWorshipServiceUseCase`). Guards acima, chama `users.setActive(id, false)` + `refreshTokens.revokeAllForUser(id)`.
- `application/use-cases/reactivate-user.use-case.ts` — `ReactivateUserUseCase`, bem menor (só existência do alvo + `setActive(id, true)`, sem guard de auto-exclusão nem de último super_admin).
- `presentation/controllers/user-management.controller.ts` — métodos `delete`/`reactivate`, resposta `200` com `userToHttp(updated)` (mesmo formato de `updateRole`/`updateProfile` — front atualiza a linha sem refetch completo).
- `presentation/routes/user-management.routes.ts` — `DELETE /admin/users/:id` e `PATCH /admin/users/:id/reactivate`, ambas `requireRole('super_admin')`, `idParamSchema` já existente.
- Erros novos em `shared-kernel/errors/domain-errors.ts` (ou reaproveitar `BadRequestError` com mensagem específica para o guard de último super_admin — decidir na implementação pelo padrão que já existe pros outros guards deste mesmo use case family).

## Frontend (`apps/admin/src/modules/users`)
- `api.ts` / `hooks/use-users.ts` — `deleteUser(id)` / `reactivateUser(id)`, mesmo padrão de `updateRole`.
- `users-page.tsx` — botão "Excluir" (ícone `Trash2`, `lucide-react`) por linha, ao lado do botão de editar contato já existente; desabilitado para a própria conta logada (mesmo guard visual já usado no `Select` de role, `user.id === loggedInUser?.id`). Usuário com `isActive: false` mostra badge "Inativo" (`Badge variant="neutral"` ou tom próprio, decidir no design pass) e o botão vira "Reativar" (ícone `RotateCcw` ou similar).
- Confirmação via `AlertDialog` do `@imw/ui-kit` — **mesmo componente já usado em `content/components/posts-section.tsx`** para excluir post, não criar um padrão novo. Texto explicando que é reversível ("pode ser reativado depois"), já que isso é verdade aqui (diferente do texto atual de post, que menciona "contate o suporte" — aqui existe reativação de verdade pela própria UI).

## Fora de escopo
- Exclusão física de linha de usuário — nunca, pelos motivos de integridade acima.
- Exclusão em massa (seleção múltipla já existe na tabela de Escala, mas não é pedida aqui para usuários).
- Notificar o usuário excluído por e-mail — sem infra de e-mail transacional no projeto (mesma exclusão já registrada em `specs/cadastro-usuario-google-oauth.md`).
- Checar `isActive` em cada requisição autenticada (revogação "em tempo real" do access token já emitido) — aceito o delay até a expiração natural do token curto.

## Critérios de aceite
- [ ] `super_admin` consegue excluir (desativar) outro usuário; a pessoa não consegue mais logar nem renovar sessão depois.
- [ ] Refresh tokens do usuário excluído são todos revogados no momento da exclusão.
- [ ] `super_admin` não consegue excluir a própria conta (botão desabilitado no front + 400 no back se forçado).
- [ ] Excluir o único `super_admin` ativo restante retorna 400 com mensagem clara, front mostra o erro.
- [ ] Usuário excluído aparece na listagem com badge "Inativo" e ação "Reativar" em vez de "Excluir".
- [ ] Reativar devolve `isActive: true` e a pessoa volta a conseguir logar normalmente.
- [ ] `content_admin`/`financial_manager`/`user_music` recebem 403 nas duas rotas novas.

## Validação (auditoria)
Preenchida após a implementação e teste manual real.
