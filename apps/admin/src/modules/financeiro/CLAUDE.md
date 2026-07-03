# apps/admin/src/modules/financeiro — Módulo restrito (financial_manager)

Escopo do subagent `financeiro-specialist`. Carrega automaticamente as skills `excel-import-validation` e `cota-orcamentaria-rule`.

## O que vive aqui
- Importação de planilha (upload com progresso em tempo real via WebSocket)
- **Lançamento manual** de dados financeiros — a mesma informação da planilha, digitada direto no site, sem precisar do Excel
- CRUD completo de lançamentos (independente da origem: importado ou manual)
- Relatórios mensais, comparativos, listagem de dízimos

## Regra de ouro: lançamento manual segue as MESMAS regras da planilha

O formulário de lançamento manual não é uma versão simplificada — ele reproduz **exatamente** a estrutura das duas planilhas reais da igreja. Isso significa dois formulários distintos (não um genérico):

### 1. Lançamento de Culto (espelha `movimento_diario_culto_guiricema.xlsx`)
Campos obrigatórios, na mesma ordem e agrupamento da planilha:
- Data do culto
- **Ofertas** (5 campos): Ofertas de Culto, Ofertas Especiais, Ofertas Construção e Reforma, Ofertas Missões, Ofertas Outras → `Total Ofertas` calculado, somente leitura
- **Dízimos por envelope** (lista dinâmica, "+ adicionar dizimista"): Nome, Rol (opcional), Valor → `Total Dízimos` calculado
- **Despesas do culto** (lista dinâmica, "+ adicionar despesa"): Nome/descrição, Data, Valor → `Total Despesas` calculado
- `Total Líquido` = Ofertas + Dízimos − Despesas, calculado e exibido em tempo real conforme o usuário digita, nunca editável diretamente.

### 2. Relatório Mensal (espelha `relatorio_financeiro_imw_guiricema.xlsx`)
- Mês / Ano
- **Entradas**: Saldo Anterior, Dízimos, Ofertas, Oferta Especial, Oferta Missões → `Total Entradas` calculado
- **Saídas** (12 categorias fixas da planilha): Luz da Igreja, Subsídio Pastoral, CAW Pastor, INSS Pastoral, Gasolina Pastor, Anuênio Pastor (11%), Expediente Pastor (10%), Oferta Missionária, Materiais de Construção, Cota Orçamentária, Água, Internet → `Total Saídas` calculado
- **Cota Orçamentária é sempre calculada, nunca digitada** — o campo aparece desabilitado/somente leitura, com a alíquota aplicada (15% ou 19%) visível ao lado (ver skill `cota-orcamentaria-rule`)
- **Resumo**: Total Entradas + Saldo Anterior, Total Saídas, Saldo para o Mês Seguinte — todos calculados

> Ao lançar os cultos do mês primeiro, o Relatório Mensal pode ser **pré-preenchido automaticamente** somando os cultos já lançados (dízimos + ofertas), restando ao tesoureiro só completar as despesas administrativas que não vêm do culto. Isso é o mesmo mecanismo do import agregado — ver `generatedFrom: 'aggregated_from_services'` no modelo de dados.

## CRUD — mesmas regras para os dois formulários
- **Criar**: formulário acima, validado com o mesmo schema Zod usado na importação de planilha (`packages/shared/schemas/financeiro.ts`) — não existe schema "light" para o caminho manual.
- **Editar**: reabre o mesmo formulário pré-preenchido. Editar um `WorshipService` recalcula automaticamente o `MonthlyReport` que dependia dele, se já tiver sido gerado (avisar o usuário disso antes de salvar).
- **Excluir**: soft delete (`deletedAt`), nunca físico — é dado de prestação de contas da igreja, precisa ficar auditável mesmo "excluído". Exclusão sempre pede confirmação e sempre grava em `FinancialAuditLog`.
- **Auditoria**: toda criação/edição/exclusão manual grava em `FinancialAuditLog` com `userId`, ação e `details` (diff do que mudou) — diferente da importação, que audita o `ImportJob` inteiro.

## Regras de exibição de dado sensível
- Nome de dizimista (`TitheEntry.donorName`) nunca aparece em texto plano por padrão — usar o padrão de revelação progressiva (blur + botão "revelar", ver preview de referência `dashboard-financeiro-imw.html`).
- Formatação monetária sempre em `pt-BR` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`), nunca hardcoded.
- Filtros por dia/mês/ano e comparativo (mês a mês, ano a ano) — ver `specs/dashboard-financeiro-filtros.md`.

## Import de planilha e export (ver specs/dropzone-import-financeiro.md e specs/export-planilha-financeiro.md)
- O botão "Importar planilha" (`lancamentos-section.tsx`) abre `ImportPanel` (`components/import-panel.tsx`): escolha do tipo, dropzone de `.xlsx`, fila de jobs em andamento.
- Este é o **primeiro uso real do Redux Toolkit no admin** (`apps/admin/src/store`, `<Provider>` em `App.tsx`) — a fila de import (`modules/financeiro/store/import-jobs.slice.ts`) é estado de domínio compartilhado (múltiplos imports simultâneos, cada um com progresso via WebSocket), por isso é Redux e não Zustand, conforme a regra dos três tipos de estado do `apps/admin/CLAUDE.md`. `useFinanceiroUiStore` (Zustand) continua só com o estado de UI local do painel (aberto/fechado).
- Client WebSocket em `modules/financeiro/lib/import-socket.ts`, seguindo a skill `websocket-progress-pattern` à risca: token só na primeira mensagem, nunca na URL; fallback pro `GET /financeiro/imports/:jobId/status` se a conexão cair.
- Cada linha de culto/relatório em `lancamentos-section.tsx` tem um botão `Download` que baixa a planilha exportada (fiel ao template original) via `exportWorshipServiceRequest`/`exportMonthlyReportRequest` — já protegido pelo `RoleGuard` do módulo, reforçando (não substituindo) o RBAC do backend.
