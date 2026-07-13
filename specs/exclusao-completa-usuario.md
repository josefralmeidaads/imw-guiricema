# Spec: Exclusão completa (irreversível) de usuário + troca de senha pelo super_admin

## Objetivo
`specs/exclusao-usuario-admin.md` cobre o soft delete (`isActive: false`, reversível via "Reativar") — essa
spec continua válida e **não é alterada**. Esta spec fecha duas lacunas novas, pedidas explicitamente pelo
usuário do sistema (o pároco/administrador da igreja) a partir da tela de Usuários:

1. `super_admin` consegue definir uma senha nova para **outro** usuário (não existe hoje nenhum endpoint de
   troca de senha, nem self-service nem administrativo).
2. Uma segunda forma de exclusão, **irreversível e completa** ("Remover por completo"), distinta e mais
   forte que o "Excluir" (soft, reversível) que já existe.

## Troca de senha

`super_admin` digita a senha nova diretamente num formulário (sem geração automática/e-mail — não existe
infra de e-mail transacional no projeto, mesma limitação já registrada em
`specs/cadastro-usuario-google-oauth.md`). Mesma regra de força já usada no cadastro:
`z.string().min(8, 'Senha deve ter no mínimo 8 caracteres')` (`createUserSchema`/`registerUserSchema` em
`packages/shared/schemas/user.ts`) — reaproveitada como `updateUserPasswordSchema`, nunca reinventada.

Escopo desta troca é só **para a conta de outra pessoa** — mesmo guard de `DeleteUserUseCase`
(`targetUserId === actingUserId` → 400). Trocar a própria senha via este fluxo é fora de escopo (não existe
hoje nenhum fluxo de "esqueci minha senha"/troca própria em lugar nenhum do sistema — lacuna maior, não
pedida nesta tarefa).

### Backend
- `UserRepository.updatePassword(id, passwordHash): Promise<User>` — mesmo padrão de `updateRole`/`updateProfile`.
- `UpdateUserPasswordUseCase` — guard de auto-alteração, hasheia com `PasswordHasher` (`bcrypt-password-hasher.ts`) já existente.
- `PATCH /admin/users/:id/password`, `requireRole('super_admin')`, body validado por `updateUserPasswordSchema`.

### Frontend
- Botão novo por linha (ícone `KeyRound`), desabilitado para a própria conta — mesmo padrão visual do
  `Select` de role e do botão "Excluir" já desabilitados para `user.id === loggedInUser?.id`.
- Sheet/Dialog pequeno com campo de senha + confirmação, React Hook Form + `zodResolver(updateUserPasswordSchema)`.

## Exclusão completa ("Remover por completo")

### Decisão: marcador `deletedAt`, nunca `DELETE FROM "user"`
Mesmo motivo de integridade referencial já documentado em `specs/exclusao-usuario-admin.md`:
`schedule_assignment.user_id` e `financial_audit_log.user_id` não têm `ON DELETE CASCADE`. Em vez de mexer
nessas constraints (risco alto, fora de proporção pro pedido), a exclusão completa usa uma **segunda coluna**,
`user.deleted_at` (nullable, distinta de `is_active`):
- `isActive: false` continua sendo o soft delete de sempre — reversível, linha intacta.
- `deletedAt: <timestamp>` é a exclusão completa — irreversível, PII apagado, nunca aparece mais na
  listagem, `ReactivateUserUseCase` recusa reverter.

A linha do usuário **continua existindo fisicamente** — é o que preserva a integridade referencial sem
qualquer mudança de FK/constraint. "Completa"/"irreversível" aqui significa: apagado da listagem, PII
apagado (ver regra abaixo), e sem nenhum caminho de volta na UI/API — não significa remoção física da linha.

### Regra do nome — só preservado para quem tinha acesso ao financeiro
Decisão do usuário (via `AskUserQuestion`, 2026-07-13): o **nome** de um usuário removido por completo só
continua legível associado ao seu histórico se essa pessoa tinha algum tipo de acesso ao financeiro
(`role === 'financial_manager' || role === 'super_admin'`) — regra por **tipo** (role), não por existência
de linhas em `financial_audit_log`. Justificativa: rastreabilidade de quem fez o quê no financeiro é uma
exigência de auditoria mais forte que a de qualquer outro módulo (ver
`apps/api/src/modules/financeiro/CLAUDE.md`, "dado que precisa ficar auditável mesmo 'excluído'").

`HardDeleteUserUseCase`:
- `hasFinancialAccess = target.role === 'financial_manager' || target.role === 'super_admin'`.
- **Sem** acesso financeiro: `name` → `'Usuário removido'`, `email` → placeholder único
  (`deleted-${id}@removido.local` — `email` não é nullable e tem índice único, precisa continuar único),
  `phone`/`googleId`/`passwordHash`/`gender` → `null`.
- **Com** acesso financeiro: mesma limpeza acima, **exceto** `name`, que fica intacto.
- Sempre: `isActive: false`, `deletedAt: now()`, revoga todos os refresh tokens
  (`RefreshTokenRepository.revokeAllForUser`, mesmo método do soft delete).

### Guards de domínio (mesmos de `DeleteUserUseCase`)
- Não pode remover a própria conta (`targetUserId === actingUserId` → 400).
- Bloqueia remover o último `super_admin` ativo do sistema.
- Idempotente: já com `deletedAt` preenchido → no-op, retorna o usuário como está (evita corrida de duplo-clique).

### Efeito na listagem — sem caminho de volta
- `ListUsersUseCase` passa a filtrar `deletedAt IS NULL` — usuário removido por completo nunca mais aparece
  em `GET /admin/users`, diferente do soft delete (que aparece com badge "Inativo" + botão "Reativar").
- `ReactivateUserUseCase` ganha um guard novo: se `deletedAt !== null`, rejeita com mensagem clara
  ("Usuário removido por completo, não pode ser reativado") — via de mão única de verdade.

### Efeito em dados históricos já gerados
- **Escalações (`schedule_assignment`)**: cada linha já guarda `userName` como cópia (snapshot) feita no
  momento da escala (`ScheduleAssignment.userName`, ver `apps/api/src/modules/escalacoes/domain/entities/escalacoes.entities.ts`)
  — **não depende de um join vivo com `user`**. Uma escala já gerada continua mostrando o nome como estava
  na época, mesmo depois do PII do usuário ser apagado. O que muda: a linha ganha um selo visual "Usuário
  removido" (via um novo booleano exposto por `UserDirectoryPort`, ver abaixo) para deixar claro que aquela
  pessoa não está mais no sistema — próximas gerações de escala nunca mais incluem esse usuário (ele para
  de aparecer em `GET /escalacoes/schedule-assignments/eligible-users`, que já filtra por usuário ativo).
- **Financeiro (`financial_audit_log`)**: sem UI de auditoria hoje (não existe tela que liste essas linhas).
  A regra do nome preservado (acima) garante que, se uma tela desse tipo existir no futuro, o `JOIN` contra
  `user.name` continue resolvendo pra quem tinha acesso financeiro — não é uma mudança de comportamento
  visível agora, é uma garantia de que a auditoria não vira letra morta.
- `UserDirectoryPort` (consumida por `escalacoes`) ganha um método pequeno para expor `deletedAt`/`isRemoved`
  por `userId` — só um boolean, nunca a rota administrativa completa (`content_admin` não tem RBAC pra
  `/admin/users` e não deve precisar dela só para saber que uma pessoa saiu do sistema).

### Backend
- Migration: `user` ganha `deleted_at TIMESTAMPTZ NULL` (revisada por `migration-reviewer` antes de aplicar).
- `HardDeleteUserUseCase` (novo, ao lado de `DeleteUserUseCase`), regras acima.
- `POST /admin/users/:id/hard-delete`, `requireRole('super_admin')`.

### Frontend
- Segunda ação por linha, distinta de "Excluir" (soft, já existe e continua reversível): "Remover por
  completo" — visual mais severo (cor/ícone mais fortes que o "Excluir" atual, ex. `UserRoundX`).
- Confirmação num `AlertDialog` estilizado (tokens do design system, nunca hex fixo): título de alerta forte,
  explica que é **irreversível**, explica a regra do nome (preservado só para Tesouraria/Super admin), e pede
  para digitar o nome do usuário como confirmação extra — primeira vez que o projeto usa o padrão
  "digite para confirmar", justificado pelo peso da ação (sem volta, diferente de toda ação destrutiva
  anterior do sistema, que sempre tinha reversão).
- Usuário removido por completo nunca mais aparece na tabela (o backend já filtra) — sem estado "Inativo +
  Reativar" para ele, diferente do soft delete.

## Fora de escopo
- Fluxo de "esqueci minha senha"/troca da própria senha — não existe em lugar nenhum do sistema hoje, não é
  pedido aqui.
- Exclusão física de linha (`DELETE FROM "user"`) — nunca, mesmo motivo de integridade referencial de
  `specs/exclusao-usuario-admin.md`.
- Tela de auditoria financeira (listagem de `financial_audit_log`) — não existe hoje, esta spec só garante
  que a informação necessária para ela (o nome) continua íntegra caso ela seja construída no futuro.
- Exclusão em massa — só uma pessoa por vez, mesmo padrão do soft delete.

## Critérios de aceite
- [ ] `super_admin` consegue definir uma senha nova para outro usuário; a pessoa consegue logar com a senha nova.
- [ ] `super_admin` não consegue trocar a própria senha por este fluxo (400).
- [ ] `super_admin` consegue "Remover por completo" um usuário sem acesso financeiro — nome/e-mail/telefone/
      gênero/googleId apagados, usuário some da listagem, `GET /admin/users` nunca mais retorna essa pessoa.
- [ ] `super_admin` consegue "Remover por completo" um usuário `financial_manager`/`super_admin` — mesma
      limpeza, exceto `name`, que continua intacto.
- [ ] Tentar reativar um usuário removido por completo retorna erro claro, sem reverter nada.
- [ ] Não é possível remover por completo a própria conta nem o último `super_admin` ativo.
- [ ] Escalações já geradas por um usuário removido continuam mostrando o nome histórico (snapshot), com um
      selo "Usuário removido" ao lado.
- [ ] `content_admin`/`financial_manager`/`user_music` recebem 403 nas duas rotas novas.

## Validação (auditoria — 2026-07-13)
**Incidente real encontrado pelo usuário em teste manual**: login parou de funcionar
(`{"message":"column UserEntity.deleted_at does not exist"}`) assim que o admin foi testado após a
implementação. Causa: a migration `AddDeletedAtToUser` foi escrita e registrada em
`data-source.ts`, revisada pelo `migration-reviewer` (que aprovou o arquivo), mas nunca **executada**
contra o Postgres local — `typecheck`/testes (que usam repositórios fake) passaram normalmente sem
detectar isso. Qualquer `SELECT` na tabela `user` (inclusive login, sem nenhuma relação com esta
feature) falhava porque a coluna simplesmente não existia no banco de verdade.

Corrigido rodando `pnpm --filter api migration:run` contra o Postgres local. Gerou a skill
`database-migration-workflow` e uma seção nova em `apps/api/CLAUDE.md` — "escrever/registrar uma
migration não é o mesmo que aplicá-la", com o checklist que faltou aqui.
