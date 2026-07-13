---
name: database-migration-workflow
description: Use sempre que criar uma migration nova do TypeORM em apps/api/src/database — garante que ela seja de fato executada contra um banco real antes de qualquer código depender da mudança de schema, nunca só escrita e registrada.
---

# Escrever uma migration não é o mesmo que aplicá-la

## O incidente que originou esta skill
Uma migration (`AddDeletedAtToUser`) foi escrita, revisada pelo `migration-reviewer` e registrada em
`data-source.ts` — mas nunca executada contra o Postgres local. O código (entidade, repositório,
use cases) já assumia a coluna `deleted_at` existindo. Resultado: **login quebrou em produção
local** com `column UserEntity.deleted_at does not exist` assim que o usuário testou a tela, porque
qualquer `SELECT` na tabela `user` (inclusive o login, que não tem nada a ver com a feature nova)
passou a falhar. O `migration-reviewer` fez seu trabalho corretamente (revisou o arquivo) — a etapa
que faltou foi rodar a migration de verdade, que não é responsabilidade dele (ele é somente
leitura, por desenho).

## As quatro etapas — nenhuma substitui a outra
1. **Escrever** o arquivo de migration (`apps/api/src/database/migrations/`) — `up()`/`down()`.
2. **Registrar** em `apps/api/src/database/data-source.ts` (import + array `migrations`). Uma
   migration não registrada nunca roda, nem localmente nem em produção.
3. **Revisar** com o subagent `migration-reviewer` (risco de perda de dados, lock, índice
   faltando) — mas ele nunca aplica nada, é leitura pura.
4. **Executar de verdade contra um banco real** antes de considerar a tarefa concluída:
   ```
   pnpm --filter api migration:run
   ```
   Contra o Postgres local (`docker compose up -d postgres`, já parte do setup padrão do projeto).
   Só depois de rodar isso — e ver `Migration ... has been executed successfully.` no output — é
   seguro dizer que a feature está pronta, mesmo que typecheck/lint/testes (que usam
   repositórios FAKE em memória, nunca o Postgres real) já estejam verdes.

## Por que os testes não pegam isso
Toda a suíte Vitest do `apps/api` roda contra fakes em memória (`test-utils/fakes/*.ts`), nunca
contra TypeORM/Postgres de verdade — então testes 100% verdes **não provam** que uma migration foi
aplicada. `typecheck` também não pega: a entidade TypeScript (`UserEntity.deletedAt`) compila
normalmente porque o TypeORM só valida a coluna em runtime, contra o schema real do banco. Isso
significa que esse tipo de erro só aparece quando alguém (usuário ou você) realmente exercita a
aplicação contra um banco de verdade — exatamente o que aconteceu no incidente.

## Checklist antes de dizer "pronto" para qualquer tarefa com migration nova
- [ ] Migration registrada em `data-source.ts`?
- [ ] `migration-reviewer` rodou e não levantou risco alto sem mitigação?
- [ ] `pnpm --filter api migration:run` foi executado contra o Postgres local (ou o ambiente que
      você está usando para testar) DEPOIS da revisão, e o output confirma sucesso?
- [ ] Se o container da API já estava rodando antes da migration, reinicie-o (ou confie que o
      próximo restart/hot-reload vai reconectar) — TypeORM não recarrega schema sozinho em runtime.

## Em produção isso já está coberto — não duplicar
`infra/deploy.sh` já roda `migration:run` automaticamente antes de trocar o container da API (ver a
skill `production-deploy-pipeline`) — o gap do incidente foi só no fluxo de desenvolvimento local,
que não tem esse mesmo cinto de segurança automático.
