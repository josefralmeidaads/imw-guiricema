# Migração de controles nativos → shadcn/ui em apps/admin

## Contexto

O redesign shadcn.io de `apps/admin` (Fases 1–4, specs/admin-shadcn-redesign.md e
`admin-redesign-brief-completo.md`) já cobriu tokens, sidebar, dashboards e a tela
`/escalacoes/midia`. Auditoria pontual (2026-07-15) na tela de Escalações — motivada por um
pedido de redesign externo que citava "calendário estilo shadcn" — encontrou controles nativos
do browser ainda espalhados por `apps/admin`, sobrevivendo às fases anteriores por não serem o
foco delas. Decisão do usuário: eliminar **todo** controle nativo do admin (exceto onde a trava de
auth visual proíbe mexer) e usar shadcn/ui em tudo, mesmo fora de Escalações.

**Preservar 100%: lógica, contratos de API, payloads, RBAC, validação Zod. Isto é troca de
apresentação, não de comportamento.**

## Trava intocável

- **Login, cadastro, aprovação pendente**: zero mudança visual — `modules/auth/login-page.tsx`,
  telas de cadastro e `modules/auth/components/button.tsx` (Button com `gold`/`terracotta`/
  `parchment`/`sage` fixos) ficam fora de escopo. Ver skill `review-auth-visual-lock`.
- `apps/site` não é tocado.
- `auth-protection-reviewer` roda no fim de cada fase antes de qualquer merge.

## Inventário (grep 2026-07-15)

### 1. `<input type="date">` nativo — 4 arquivos
- `apps/admin/src/modules/financeiro/components/culto-form-sheet.tsx`
- `apps/admin/src/modules/escalacoes/components/schedule-assignment-form-sheet.tsx`
- `apps/admin/src/modules/escalacoes/components/generate-schedule-sheet.tsx` (datas de sábado
  excepcional)
- `apps/admin/src/modules/content/components/post-form-sheet.tsx`

→ Trocar por `DatePicker` (Popover + Calendar shadcn), locale pt-BR, sem risco de timezone
(serializar a mesma data local que o input nativo já produzia).

### 2. `<select>` nativo — nenhum encontrado
Todos os selects já são o componente shadcn `Select`. Sem trabalho aqui.

### 3. `<button>` hand-rolled (não usa o `Button` do ui-kit) — ~33 arquivos
Amostrado: `theme-toggle.tsx`, `dashboard-layout.tsx` (logout), `users-page.tsx` (editar/trocar
senha/excluir/reativar — 4 botões só nesse arquivo), `sidebar-nav-item.tsx`,
`sidebar-nav-group.tsx`, `mobile-nav.tsx`, `sidebar-trigger.tsx`, Sheets de formulário de todos os
módulos (botão "Cancelar" no footer, ver `schedule-assignment-form-sheet.tsx:218-224`), e outros
listados no grep bruto. Precisa de triagem por arquivo: alguns podem já estar corretos como
`<button>` cru intencional (ex.: gatilho de ícone dentro de um componente de terceiros que exige
elemento nativo) — checar caso a caso, não converter automaticamente.

Fora de escopo: `modules/auth/login-page.tsx`, `modules/auth/components/button.tsx` (trava de
auth).

### 4. Tooltip via atributo `title` nativo em vez de componente
A maioria dos `title=` encontrados é prop de componente (`SectionCardHeader`, `EmptyState`,
`ErrorFallback`, `StatCard` etc.) — falso positivo, não é HTML nativo. Um caso real confirmado:
`midia-schedule-mobile-list.tsx:173` (tooltip nativo do browser num badge "usuário removido").
Levantar os demais durante a Fase 3 (grep já não distingue os dois casos automaticamente).

### 5. Primitivos shadcn ausentes em `packages/ui-kit`
Hoje só existe: `Button, Input, Label, Select, Sheet, Table, Tabs, Toast/Toaster, Badge, Card,
Checkbox, AlertDialog, Dialog, Skeleton, EmptyState, ErrorFallback, Dropzone, Textarea`.

Faltam (necessários pros itens acima): `Calendar`, `Popover`, `Tooltip`. Prováveis follow-ups:
`Command`/`Combobox` (campo "Pessoa" do Sheet de Escalações, se a lista de usuários justificar
busca), `Separator`, `DropdownMenu` (ações "mais opções"), `Avatar` — só criar se um caso de uso
real aparecer na migração, não especulativamente (ver regra do `CLAUDE.md` raiz contra
abstração prematura).

## Fases

**Fase 0 — Primitivos no ui-kit**: adicionar `Calendar`, `Popover`, `Tooltip` via
`shadcn-ui-cli-adoption`/`refactor-shadcn-component`. Sem consumidor ainda, zero risco de
regressão visual em tela existente.

**Fase 1 — DatePicker**: migrar os 4 `<input type="date">` (item 1) para o novo `DatePicker`.
Prioridade: Escalações (motivo original do pedido) → Financeiro → Content. Preservar formato
serializado enviado à API (Date real, não string) e schema Zod de cada formulário.

**Fase 2 — Button hand-rolled → ui-kit Button**: módulo por módulo (shell primeiro, depois
Financeiro, Content, Users, Escalações restante), convertendo os `<button>` crus pro componente
`Button` com a `variant` visual equivalente. Nunca tocar `modules/auth` (trava).

**Fase 3 — Tooltip real**: trocar `title=` nativo remanescente por `Tooltip` do ui-kit em botões
só-ícone; aria-label onde faltar.

**Fase 4 — Combobox/Separator/DropdownMenu**: só os pontos onde a Fase 1–3 revelar necessidade
real (ex.: campo "Pessoa" do Sheet de Escalações, se a busca compensar a lista atual).

Cada fase roda `run-ui-quality-gate` (typecheck, lint, testes, E2E headed, cobertura de tema,
`review-auth-visual-lock`) antes de avançar pra próxima.

## Critério de aceite
- Nenhum `<input type="date">`, `<select>` nativo ou `<button>` hand-rolled fora de
  `modules/auth` (trava) restando em `apps/admin/src`.
- Zero mudança de payload/contrato/RBAC.
- Zero diff visual em login/cadastro/aprovação pendente.
- `run-ui-quality-gate` verde a cada fase.
