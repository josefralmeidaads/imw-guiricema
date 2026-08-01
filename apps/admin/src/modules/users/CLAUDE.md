# apps/admin/src/modules/users — Gestão de usuários (front)

Escopo do subagent `users-specialist`. Só acessível a `super_admin` (`RoleGuard allow={['super_admin']}` em
`router.tsx`).

## O que vive aqui
- `users-page.tsx` — tabela de usuários: aprova cadastro pendente (`role: null`), reatribui role, edita
  contato (telefone/gênero), troca senha, exclui (soft) ou remove por completo.
- `components/create-user-sheet.tsx` — criação direta pelo super_admin (já com role e senha definidos).
- `components/edit-user-profile-sheet.tsx` — só telefone/gênero.
- `components/change-password-sheet.tsx` — troca de senha de **outro** usuário (botão desabilitado para a
  própria conta, mesmo guard visual do `Select` de role).
- `components/hard-delete-user-dialog.tsx` — confirmação "digite o nome para confirmar" da exclusão
  completa (irreversível) — ver abaixo.
- `hooks/use-users.ts` — todas as mutações, mesmo padrão de toast de sucesso/erro por ação.

## Dois botões de exclusão — não confundir visualmente
| Botão | Ícone | Reversível | O que faz |
|---|---|---|---|
| "Excluir" | `Trash2` | Sim (via "Reativar") | `isActive: false` — já existia antes desta capacidade |
| "Remover por completo" | `UserRoundX` | **Não, nunca** | Apaga PII, some da listagem pra sempre |

`AlertDialog` do "Remover por completo" pede para digitar o nome do usuário como confirmação extra — único
lugar do projeto com esse padrão, reservado para ações sem nenhuma forma de reversão (ver
`specs/exclusao-completa-usuario.md`). Nunca reaproveitar esse padrão "digite para confirmar" para o
"Excluir" soft (que é reversível, não precisa dessa fricção extra).

## Troca de senha
Botão `KeyRound` por linha, desabilitado para a própria conta (`user.id === loggedInUser?.id`, mesmo guard
já usado no `Select` de role e no "Excluir"). Sem geração automática de senha nem e-mail — o super_admin
digita a senha nova e repassa pro usuário por fora do sistema (sem infra de e-mail transacional no
projeto).

## Usuário removido por completo nunca aparece aqui
Diferente do soft delete (que mostra badge "Inativo" + botão "Reativar" na mesma listagem), um usuário
removido por completo (`deletedAt` preenchido no backend) é filtrado antes de chegar em `GET /admin/users`
— não existe nenhum estado visual para ele nesta tela, porque ele simplesmente não está mais na lista.

## Lista de perfis: fonte única (`lib/role-options.ts`) — 2026-08-01
`ROLE_OPTIONS` vive em `lib/role-options.ts` e é consumida pelas DUAS telas que escolhem perfil: o
`Select` de "Novo usuário" (`components/create-user-sheet.tsx`) e o `Select` de troca de perfil na
tabela (`users-page.tsx`).

**Bug real:** as duas mantinham a mesma lista duplicada e elas divergiram — a tabela já oferecia os
perfis de Louvor, mas o formulário de cadastro só tinha os 4 originais (`content_admin`,
`financial_manager`, `super_admin`, `user_music`). Resultado: era impossível cadastrar alguém de
Louvor direto; a única saída era criar com outro perfil e reatribuir depois pela tabela.

Hoje a lista cobre os 7 perfis atribuíveis — os 3 administrativos gerais, o cluster de Mídia
(`content_admin` como gestor de conteúdo + `user_music` como escala) e o de Louvor
(`content_admin_louvor`, `louvor_back_vocal`, `louvor_instrumental`). Role novo em `userRoleSchema`
(packages/shared) entra **só aqui**; `ROLE_ACCENT_COLORS`/`ROLE_ICONS` (`users-page.tsx`) são
`Record<UserRole, …>`, então o compilador já cobra o lado visual.
