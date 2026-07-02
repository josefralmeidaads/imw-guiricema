# IMW Guiricema — Monorepo

Sistema web da 1ª Igreja Wesleyana de Guiricema/MG: site público (notícias/eventos com efeitos 3D/parallax), dashboard administrativo (gestão de conteúdo) e módulo financeiro restrito (importação de planilha **+ lançamento manual**, ambos com CRUD completo).

Este repositório já vem com a estrutura de pastas, todos os `CLAUDE.md` de contexto, skills, subagents e specs necessários para o Claude Code continuar a implementação com contexto correto desde o primeiro prompt.

## O que já está aqui
```
imw-guiricema/
├── CLAUDE.md                              ← convenções globais + os 3 perfis de usuário
├── apps/
│   ├── site/CLAUDE.md                     ← vitrine pública (parallax/3D/carousel)
│   ├── admin/CLAUDE.md                    ← dashboard geral
│   │   └── src/modules/
│   │       ├── content/CLAUDE.md          ← CRUD posts/eventos/carousel
│   │       └── financeiro/CLAUDE.md       ← lançamento manual + import, regras de exibição
│   └── api/CLAUDE.md                      ← Clean Architecture geral
│       └── src/modules/financeiro/
│           ├── CLAUDE.md                  ← regra de cota + duas origens, uma validação
│           ├── domain/                    ← Money, calcularCotaOrcamentaria (+ testes), entidades, interfaces de repositório
│           └── application/use-cases/     ← create/update/delete de WorshipService e MonthlyReport (manual + importado)
├── packages/shared/
│   ├── CLAUDE.md
│   └── schemas/financeiro.ts              ← schema único usado por formulário manual E parser de planilha
├── .claude/
│   ├── agents/                            ← 6 subagents (financeiro, content, site-design, api-architect, migration-reviewer, test-writer)
│   └── skills/                            ← 6 skills (cota, excel-import, websocket-progress, rbac-guard, shadcn-dashboard, content-crud)
└── specs/                                 ← 6 specs (auth-rbac, cota, lançamento manual, posts/eventos, filtros, upload)
```

## O que falta implementar
O código de domínio do módulo financeiro (`Money`, `calcularCotaOrcamentaria`, entidades, use cases de CRUD) já está escrito e testável. **Falta**: os controllers/rotas Fastify ligando isso ao HTTP, as implementações TypeORM dos repositórios, o parser de Excel, o gateway WebSocket, e todo o frontend (React) dos três apps.

## Como continuar com o Claude Code
1. Abra este diretório com `claude` no terminal.
2. Rode `pnpm install` na raiz (workspaces já configurados).
3. Peça para implementar módulo por módulo, deixando os subagents entrarem em ação naturalmente pela `description` de cada um — por exemplo:
   > "Implemente os controllers Fastify e as rotas do módulo financeiro, incluindo os endpoints de lançamento manual (criar/editar/excluir culto e relatório mensal), usando os use cases já existentes em `application/use-cases`."
4. Para o frontend do lançamento manual, referencie o spec:
   > "Implemente o Formulário A e B descritos em `specs/lancamento-manual-financeiro.md`, dentro de `apps/admin/src/modules/financeiro`, usando React Hook Form + Zod com o schema de `packages/shared/schemas/financeiro.ts`."
5. Peça revisão de migration com o subagent `migration-reviewer` antes de aplicar qualquer migration em produção.
6. Peça testes com o subagent `test-writer` para qualquer regra nova de domínio.

## Os 3 perfis de usuário (recapitulando)
| Perfil | Acesso |
|---|---|
| Visitante | `apps/site`, sem login |
| `content_admin` | `apps/admin`, CRUD de posts/eventos/carousel — **sem** acesso ao financeiro |
| `financial_manager` | `apps/admin`, módulo financeiro restrito — import de planilha **e** lançamento manual, ambos com CRUD completo |
