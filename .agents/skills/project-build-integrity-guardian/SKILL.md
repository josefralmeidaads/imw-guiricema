---
name: project-build-integrity-guardian
description: Use for macro integrity checks in react/vite/typescript projects — imports, exports, aliases, typecheck, lint, build, and post-task validation — to ensure the whole project compiles and types correctly after any change, without masking errors with any, ts-ignore, or eslint-disable.
---

# project-build-integrity-guardian

## Finalidade

Analisar o projeto como um todo para **prevenir e corrigir** erros de imports, exports, aliases, dependências, tipagens, rotas, build, typecheck, lint e integração entre arquivos — especialmente após uma task que alterou múltiplos arquivos React/TS/TSX.

Esta Skill **PODE editar código**, mas com escopo restrito à integridade de build/typecheck/imports causada pela task. Ela **não substitui** `safe-react-patch-runner` (que aplica o patch da feature) nem `react-test-coverage-guardian` (que cuida de testes e coverage). Ela atua **depois** ou **em paralelo** como guardiã da compilação.

---

## Quando usar

- O usuário quer verificar se a task não quebrou o projeto.
- O usuário pede build, typecheck, lint, compilação ou validação final.
- Há erro de import/export após uma alteração.
- Há erro de alias (`@/components`, `@/pages`, `@/lib`, `@/hooks` etc.).
- Há erro de TypeScript (tipos incompatíveis, props ausentes, tipos `unknown`).
- Há erro de Vite build.
- Um arquivo foi movido, componente renomeado ou path alterado.
- Uma task alterou múltiplos arquivos React/TS/TSX.
- O usuário quer visão macro do projeto antes de implementar.
- O usuário pede: "olhar o projeto inteiro", "ver imports", "garantir que não quebre build", "validar tudo depois da task".

---

## Diferença para as outras Skills

| Skill | Domínio |
|---|---|
| `ui-ux-task-planner` | Planejamento visual — produz plano, não código |
| `project-design-system-reader` | Leitura de padrões shadcn/Tailwind/lucide — somente leitura |
| `react-test-coverage-guardian` | Testes unitários, snapshots, Playwright e coverage |
| `safe-react-patch-runner` | Aplicação segura do patch da feature |
| `e2e-auth-state-manager` | Autenticação em testes E2E Playwright |
| **`project-build-integrity-guardian`** | **Integridade macro: imports, exports, aliases, typecheck, lint, build** |

---

## Workflow — Antes da task (análise preventiva)

1. **Leia obrigatoriamente** `AGENT.md`, `CLAUDE.md`, `README.md`, `CONTRIBUTING.md` ou equivalentes.
2. Leia `package.json`:
   - package manager (npm/yarn/pnpm)
   - scripts disponíveis: `build`, `typecheck`, `lint`, `test`, `test:coverage`, `test:e2e`, `coverage:all`
   - dependências principais e de desenvolvimento
3. Leia configs de compilação:
   - `vite.config.ts` ou `vite.config.js` — aliases configurados
   - `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` — paths, baseUrl, strict mode
   - `eslint.config.js` ou `.eslintrc.*` — regras ativas
   - `vitest.config.ts` se existir
   - `playwright.config.ts` se a task envolver E2E
4. Mapeie a **visão macro do projeto**:
   - Aliases e seus destinos reais
   - Entrypoints (`src/main.tsx`, `src/App.tsx`)
   - Estrutura de rotas (React Router, TanStack Router, file-based)
   - Páginas e componentes compartilhados
   - Barrel exports (`index.ts`) e re-exports
   - Hooks, services/API, lib/utils
   - Tipos e interfaces centrais
   - Schemas de validação (zod, yup)
   - Testes relacionados aos arquivos que serão alterados
5. Identifique **riscos de integridade** antes de editar:
   - Imports que dependem dos arquivos que serão alterados
   - Componentes que re-exportam o que vai mudar
   - Risco de circular dependency
   - Tipos que referenciam estruturas a alterar

---

## Workflow — Depois da task (validação pós-patch)

### Fase 1 — Inspeção estática

6. Verifique **imports quebrados**:
   - Arquivos referenciados que não existem mais
   - Aliases mal resolvidos
   - Casing incorreto em paths (case-sensitive em CI/Linux)
   - Imports de default onde foi exportado named, ou vice-versa
7. Verifique **exports quebrados**:
   - Barrel exports que removem o que outros arquivos importam
   - Re-exports de componentes renomeados
8. Verifique **tipos incompatíveis**:
   - Props obrigatórias ausentes
   - Tipos `any` introduzidos sem autorização
   - Interfaces divergentes entre produtor e consumidor
9. Verifique **componentes renomeados** sem atualização de todos os consumidores.
10. Verifique **rotas quebradas** — path de rota que não corresponde mais ao arquivo.
11. Verifique **mocks de teste** desatualizados por mudança de assinatura.
12. Verifique **snapshots desatualizados** por mudança intencional de UI — atualizar somente quando a mudança for intencional e documentada.

### Fase 2 — Execução de validações

Execute na ordem abaixo, parando para corrigir antes de prosseguir quando possível:

```
1. tsc --noEmit           → ou: yarn typecheck / npm run typecheck
2. eslint src/            → ou: yarn lint / npm run lint
3. yarn test              → ou: npm run test (unitários relacionados)
4. yarn build             → ou: npm run build (Vite build completo)
5. yarn test:e2e          → somente se a task envolver fluxo E2E
6. yarn coverage:all      → somente se pedido explicitamente
```

### Fase 3 — Correção de falhas causadas pelo patch

13. Corrija **imports/exports** quebrados.
14. Corrija **tipos e props** incompatíveis.
15. Corrija **mocks** desatualizados por mudança de assinatura.
16. Atualize **snapshots** somente quando a alteração visual for intencional — justifique sempre.
17. Corrija testes quebrados por mudança legítima — não remova testes, corrija-os.

---

## Regras de segurança

- **Proibido** usar `any`, `// @ts-ignore`, `// @ts-expect-error`, `// eslint-disable` para mascarar erro — corrija a causa raiz.
- **Proibido** adicionar `skipLibCheck: true` ao `tsconfig` para ocultar erro de terceiros relacionado à task.
- **Proibido** remover imports apenas por suposição — verifique uso real antes.
- **Proibido** alterar barrel exports sem verificar impacto em todos os consumidores.
- **Proibido** renomear arquivos fora do escopo da task.
- **Proibido** refatorar código além do necessário para corrigir integridade.
- **Proibido** instalar dependências sem verificar se já existem e sem justificar.
- **Proibido** alterar `package.json`, `vite.config.ts`, `tsconfig` sem diagnóstico comprovado.
- **Obrigatório** reportar erros pré-existentes que não foram causados pela task — sem corrigi-los silenciosamente.
- Se algum comando não puder ser executado no ambiente, informar o motivo claramente.

---

## Escopo de edição autorizado

### PODE editar

- Imports e exports quebrados
- Paths e aliases incorretos
- Tipos e interfaces incompatíveis causados pela task
- Props obrigatórias ausentes em componentes alterados
- Mocks de teste desatualizados por mudança de assinatura
- Snapshots, quando a alteração visual for intencional e justificada
- Pequenos ajustes em testes afetados pela task

### NÃO deve editar sem autorização explícita

- `package.json` para trocar scripts existentes
- `vite.config.ts` sem necessidade comprovada
- `tsconfig.*` sem diagnóstico comprovado
- ESLint config para esconder erro
- Componentes globais sem relação com a task
- Regras de negócio fora do escopo
- Dependências externas sem justificativa

---

## Padrões de correção

### Import quebrado por alias
```ts
// ERRADO (alias não resolvido)
import { Button } from '@/components/Button'
// CORRETO — verificar tsconfig paths e replicar alias real
import { Button } from '@/components/ui/button'
```

### Export named vs default
```ts
// ERRADO — importando default onde foi exportado named
import MyComp from './MyComp'
// CORRETO
import { MyComp } from './MyComp'
```

### Prop obrigatória ausente
```ts
// ERRADO — prop 'title' é obrigatória
<PageHeader />
// CORRETO
<PageHeader title="Parceiros" />
```

### Casing de path (case-sensitive em CI)
```ts
// ERRADO em Linux/CI
import { useAuth } from '@/hooks/UseAuth'
// CORRETO — verificar nome real do arquivo
import { useAuth } from '@/hooks/useAuth'
```

---

## Saída esperada

### Visão macro analisada
Aliases, entrypoints, estrutura de rotas e componentes mapeados.

### Arquivos inspecionados
Lista de arquivos lidos durante a análise.

### Arquivos alterados
Lista com caminho relativo de cada arquivo modificado e o motivo.

### Comandos executados e resultados

| Comando | Resultado |
|---|---|
| `yarn typecheck` | Passou / X erros |
| `yarn lint` | Passou / X warnings / X erros |
| `yarn test` | X passou, Y falhou |
| `yarn build` | Passou / Falhou |
| `yarn test:e2e` | X passou, Y falhou / Não executado |

### Problemas encontrados
Lista detalhada de cada erro com arquivo, linha e descrição.

### Problemas corrigidos
Para cada problema: o que era, o que foi feito, arquivo alterado.

### Erros pré-existentes (não causados pela task)
Lista de erros encontrados que já existiam antes — não corrigidos por estar fora do escopo.

### Pendências e riscos
O que ficou em aberto, riscos identificados e recomendações.
