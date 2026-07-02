---
name: gitignore-guardian
description: Use when the user asks to add, remove, or audit .gitignore entries. Manages what should and should not be committed in this project — coverage reports, generated artifacts, local setup files, credentials, and test output. Also handles git rm --cached for already-tracked files that need to be untracked.
---

# gitignore-guardian

## Finalidade

Gerenciar a política de `.gitignore` deste projeto: decidir o que deve e o que não deve ser commitado, e executar as operações necessárias (editar `.gitignore`, desrastrear arquivos já commitados com `git rm --cached`).

Esta Skill **PODE editar** `.gitignore` e executar `git rm --cached` com autorização explícita do usuário.

---

## Quando usar

- O usuário pede para adicionar arquivos ao `.gitignore`.
- O usuário pede para parar de rastrear um arquivo já commitado.
- O usuário pergunta "devo commitar X?".
- Antes de um PR, revisar se há arquivos que não deveriam ser commitados.
- Após gerar novos artefatos (coverage, builds, auth state) que não devem ir ao repositório.

---

## Política deste projeto: O QUE COMMITAR

### ✅ Sempre commitar

| Categoria | Exemplos |
|---|---|
| Código-fonte | `src/**/*.{ts,tsx}` |
| Configurações de ferramentas | `vite.config.ts`, `playwright.config.ts`, `playwright.coverage.config.ts`, `vite.coverage.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js` |
| Coverage configs | `.nycrc.json` |
| Testes unitários | `src/**/*.test.{ts,tsx}`, `src/**/*.spec.{ts,tsx}` |
| Snapshots de testes | `src/**/__snapshots__/*.snap` |
| Fixtures E2E | `e2e/fixtures/*.ts` |
| Specs E2E | `e2e/**/*.spec.ts` |
| Setup/teardown E2E | `e2e/coverage/global-setup.ts`, `e2e/coverage/global-teardown.ts` |
| Auth setup E2E | `e2e/auth.setup.ts` |
| Dependências | `package.json`, `yarn.lock` |
| Skills e contratos | `.agents/skills/**` (veja nota abaixo) |
| Contrato do agente | `CLAUDE.md` (não `AGENT.md` — veja abaixo) |
| CI/CD | `.github/**` |

### ❌ Nunca commitar

| Categoria | Padrão `.gitignore` | Motivo |
|---|---|---|
| Módulos instalados | `node_modules/` | Gerado por `yarn install` |
| Build de produção | `dist/`, `dist-ssr/` | Gerado por `yarn build` |
| Relatórios de coverage unitário | `/coverage/` | Gerado por `npm run test:coverage` — `/` ancora ao root para não capturar `e2e/coverage/` |
| Relatórios de coverage E2E | `/coverage-e2e/` | Gerado por `npm run test:e2e:coverage` |
| Dados brutos nyc | `/.nyc_output/` | Dados intermediários de coverage |
| Relatórios Playwright HTML | `playwright-report/`, `playwright-report-coverage/` | Gerado após testes E2E |
| Resultados de testes | `test-results/`, `blob-report/` | Artefatos temporários |
| Auth state E2E | `e2e/.auth/` | Contém tokens de sessão reais |
| Credenciais E2E | `.env.playwright`, `.env.playwright.example` | Contém senhas reais |
| Variáveis de ambiente | `.env`, `.env.local`, `*.local` | Segredos |
| Setup packages e zips | `/*.zip`, `skill_packages/`, `generated_skills/` | Instaladores locais |
| Documentação local de setup | `README.md`, `SETUP-NOVO-PROJETO.md`, `PROMPT-NOVO-PROJETO.md` | Notas locais de instalação |
| Contrato do agente (local) | `AGENT.md`, `*AGENT.md` | Configuração local do agente |
| Contexto MCP | `.chatgpt-context/` | Cache local de contexto |
| Logs | `*.log`, `logs/` | Saída de processos |
| IDE | `.vscode/` (exceto `extensions.json`), `.idea/` | Configurações locais |

---

## Fluxo de execução

### Fase 1 — Diagnóstico

1. Leia o `.gitignore` atual.
2. Execute `git status --short` para ver arquivos rastreados (`M`), não rastreados (`??`) e deletados (`D`).
3. Identifique arquivos que estão `??` (não rastreados) mas DEVERIAM estar commitados.
4. Identifique arquivos que estão `M` ou sem marcação mas NÃO deveriam estar commitados.

### Fase 2 — Arquivos não rastreados que não devem ser commitados

5. Para cada arquivo `??` que não deve ser commitado: adicione ao `.gitignore`.
6. Organize as entradas por categoria com comentários explicativos.
7. **Não adicione** padrões que capturam arquivos legítimos por engano.

### Fase 3 — Arquivos rastreados que devem parar de ser rastreados

8. Para arquivos `M` (já commitados) que devem ser ignorados:
   - Adicione ao `.gitignore`.
   - Execute `git rm --cached <arquivo>` para remover do índice sem deletar o arquivo local.
   - **Avise o usuário**: este arquivo será removido do repositório no próximo commit. Outros colaboradores terão o arquivo removido ao fazer `git pull`.
9. Nunca execute `git rm --cached` sem confirmar com o usuário para arquivos que podem ser usados por outros.

### Fase 4 — Validação final

10. Execute `git status --short` novamente para confirmar que os arquivos estão ignorados.
11. Confirme que arquivos que DEVEM ser commitados não foram acidentalmente ignorados.
12. Liste o que foi alterado.

---

## Notas específicas deste projeto

### `.agents/` e skills
As skills em `.agents/skills/` estão atualmente no `.gitignore`. Isso significa que são **locais** e não são commitadas. Outros membros do time precisam instalá-las manualmente. Se o TechLead quiser versionar as skills, remova `.agents/` do `.gitignore`.

### `AGENT.md`
O `AGENT.md` é o contrato operacional do agente — está no `.gitignore` por decisão do time (é configuração local). O `CLAUDE.md` é o ponto de entrada commitado que referencia o `AGENT.md`.

### `CLAUDE.md`
O `CLAUDE.md` **deve ser commitado** — é a documentação das skills e contratos do projeto para todos os colaboradores. Atualmente não rastreado (`??`). Execute `git add CLAUDE.md` antes do próximo commit.

### Snapshots (`.snap`)
Arquivos `__snapshots__/*.snap` **DEVEM ser commitados**. Eles são a referência visual dos componentes e precisam ser revisados em PRs como qualquer mudança de comportamento.

---

## Saída esperada

- Lista de entradas adicionadas ao `.gitignore` (com justificativa).
- Lista de arquivos desrastreados com `git rm --cached` (com aviso de impacto).
- Lista de arquivos que deveriam ser commitados mas não estão (pendentes de `git add`).
- Confirmação: `git status --short` pós-operação.
