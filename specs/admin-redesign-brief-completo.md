# Brief completo — Modernização do painel administrativo (IMW Guiricema)

> Colado pelo usuário em 2026-07-13, na íntegra, como a diretriz-mestra da tarefa "Redesign
> shadcn.io do admin" já registrada no plano/todo desta sessão. Este arquivo é a fonte de
> verdade do escopo — qualquer agente que pegar essa tarefa deve ler este documento inteiro
> antes de tocar em qualquer arquivo. Não resumir/reescrever o conteúdo abaixo, só executar.

## Regra crítica herdada de instruções anteriores desta mesma sessão (reforçada aqui pelo usuário)
NÃO alterar visualmente: página de login, página de cadastro, layout de autenticação, imagem
de fundo, cores, tipografia, tamanho/posicionamento dos formulários de auth, nem qualquer
componente exclusivo dessas telas. Alteração interna só quando indispensável (imports,
compatibilidade de TS, providers compartilhados) — nunca com diferença visual. `apps/site`
também está fora de escopo (só `apps/admin`, exceto auth).

## Papel
Arquiteto principal, product designer e especialista em React/Vite/TypeScript/Tailwind/
shadcn-ui/Radix/acessibilidade/UX de sistemas administrativos e engenharia de software deste
projeto.

## Missão
Modernização completa do painel administrativo (`apps/admin`), elevando qualidade visual,
consistência, usabilidade, responsividade e organização interna acima do exemplo oficial do
shadcn/ui — sem perder nenhuma regra de negócio, contrato de API, permissão ou integração
existente (WhatsApp, QR Code, geração de escala, import/export de planilha, gráficos).

## Preset de fundação (não aplicar cegamente)
```
pnpm dlx shadcn@latest apply --preset b1avsYXFi
```
Analisar o repositório antes (Tailwind config, organização shadcn/ui, tokens CSS existentes,
libs de gráfico, rotas, layouts autenticados, componentes compartilhados, páginas
públicas/login/cadastro, componentes com regra de negócio, integrações dependentes do DOM,
testes existentes) e decidir se aplicar via CLI é seguro ou se a aplicação deve ser manual e
seletiva (tokens/tipografia/radius/cores/superfícies/componentes/padrões de interação como
base, nunca como resultado final — personalizar pro domínio da igreja depois).

## Processo obrigatório (não pular etapas, não alterar arquivos antes da Etapa 1-4)
1. **Auditoria** — inventário de páginas, layouts, componentes, rotas, tokens visuais,
   bibliotecas, gráficos, tabelas, formulários, páginas protegidas de auth, riscos,
   dependências, duplicações, inconsistências, mapa de componentes compartilháveis. Descobrir
   nomes de arquivo reais no repo, nunca supor.
2. **Documentação de engenharia** — criar/atualizar (adaptando ao que já existir, sem duplicar):
   `CLAUDE.md`, `docs/design-system.md`, `docs/admin-architecture.md`,
   `docs/component-inventory.md`, `docs/migration-plan.md`,
   `docs/visual-regression-checklist.md`, `specs/admin-redesign.md`, `specs/admin-layout.md`,
   `specs/sidebar-navigation.md`, `specs/dashboard-components.md`, `specs/data-tables.md`,
   `specs/forms-and-filters.md`, `specs/charts-and-metrics.md`, `specs/responsiveness.md`,
   `specs/accessibility.md`, `specs/auth-visual-lock.md`, `specs/performance.md`,
   `specs/testing.md`.
3. **Estrutura de agentes** (`.claude/agents`, `.claude/commands`, `.claude/skills` — se algo
   não for suportado formalmente, manter como documentação operacional interna): criar
   `admin-ui-architect`, `shadcn-specialist`, `design-system-specialist`,
   `responsive-layout-specialist`, `accessibility-reviewer`, `data-table-specialist`,
   `chart-visualization-specialist`, `frontend-refactor-specialist`,
   `visual-regression-reviewer`, `qa-test-specialist`, `performance-specialist`,
   `auth-protection-reviewer` — cada um com responsabilidade, escopo, arquivos
   permitidos/proibidos, checklist, critérios de conclusão, instrução explícita de preservar
   login/cadastro e regras de negócio.
4. **Planejamento** — ordem das alterações, dependências, riscos, arquivos afetados/protegidos,
   estratégia de rollback, critérios de aceite, estratégia de teste e de comparação visual.
   Migração incremental em fases pequenas e verificáveis — nunca reescrita destrutiva completa.
5. **Aplicação controlada do preset** — checar estado do git, arquivos que seriam sobrescritos,
   registrar tokens/config atuais, preservar componentes customizados/auth/env
   vars/integrações/estilos de negócio.

## Design system (tokens semânticos, não valores soltos)
`background`, `foreground`, `card`, `card-foreground`, `popover`, `primary`, `secondary`,
`muted`, `accent`, `destructive`, `success`, `warning`, `info`, `border`, `input`, `ring`,
`chart-1..5`, `sidebar-background`, `sidebar-foreground`, `sidebar-active`, `sidebar-border`,
`surface-1/2/3`, `overlay`, `focus`, `disabled`. Dark mode refinado (nunca preto absoluto —
camadas escuras com profundidade sutil), contraste adequado, suporte futuro a light mode,
escalas coerentes de spacing/radius/shadow/tipografia, zero hex solto repetido.

## Áreas de foco explícitas (ver o texto completo do usuário para o detalhe de cada uma)
Tipografia · AppShell/layout principal · Sidebar (grupos: Principal/Conteúdo/Gestão/
Escalações/Administração, sem alterar permissões) · Header (breadcrumb, ações contextuais,
menu do usuário) · **Página Escalações/Mídia como prioridade** (cabeçalho com breadcrumb,
ações primárias vs. secundárias bem distintas, badge de status nunca parecendo botão
primário, card de QR Code compacto com skeleton/erro/conectado, resumo mensal só com dados
reais, lista de escala responsiva — DataTable em telas grandes, cards expansíveis em mobile,
nunca tabela horizontal ilegível —, gráfico de distribuição com paleta coerente ao tema) ·
Cards padronizados · Hierarquia de botões · Badges semânticos · Tabelas/listas · Formulários ·
Feedback e estados (loading/sucesso/erro/retry/toast/skeleton, nunca remover o que já existe,
só melhorar) · Responsividade (320px até ultrawide) · Acessibilidade (teclado, aria-label,
contraste, landmarks, `prefers-reduced-motion`) · Microinterações sutis · Performance (lazy
loading, code splitting, memoização só quando justificada, sem otimização prematura) ·
Qualidade de código (componentes pequenos e coesos, sem `any` desnecessário, sem código
morto).

## Componentes sugeridos (avaliar necessidade real, não criar genérico sem uso)
`AppShell`, `AdminSidebar`, `AdminHeader`, `PageHeader`, `PageContainer`, `PageActions`,
`Breadcrumbs`, `MetricCard`, `StatusBadge`, `EmptyState`, `ErrorState`, `LoadingState`,
`DataTable`, `DataTableToolbar`, `ResponsiveDataList`, `ConfirmDialog`, `FilterBar`,
`MonthYearPicker`, `ConnectionStatusCard`, `WhatsAppPairingCard`, `ScheduleGroup`,
`ScheduleAssignmentRow`, `BulkActionBar`, `ChartCard`, `SectionCard`, `FormSection`,
`IconButton`, `UserMenu`, `MobileNavigation`.

## Proteção de funcionalidades (não-negociável)
Não alterar endpoints/payloads/contratos de API/campos esperados/query params/nomes de
rota/comportamento de permissões/formato de planilha/funcionamento do QR Code/integração
WhatsApp. Nunca dados mockados em produção nem remoção de tratamento de erro existente. Se
uma mudança funcional for indispensável, parar e documentar antes de executar.

## Proibições explícitas
Reescrita completa desnecessária, troca de stack/roteador/gerenciador de estado sem
justificativa, troca de lib de gráfico por gosto, dependências redundantes, alteração visual
de login/cadastro, remoção de funcionalidade, dado fictício, hardcode de usuário/permissão/
mês/ano, componentes gigantes, CSS global descontrolado, `!important` como padrão, cores
aleatórias, glassmorphism exagerado, animação excessiva, baixa legibilidade por compactação.

## Fases de execução (relatar ao final de cada uma: arquivos alterados, riscos, o que foi
preservado, documentação atualizada, pendências, confirmação de que login/cadastro seguem
intactos)
1. Auditoria + documentação + arquivos protegidos + plano.
2. Tokens + tema + componentes base + tipografia.
3. AppShell + sidebar + header + navegação mobile.
4. Página Escalações/Mídia (prioridade): cards, QR Code, filtros, lista, ações, gráfico.
5. Demais páginas autenticadas: formulários, tabelas, estados.
6. Responsividade + acessibilidade + performance + testes + regressão visual.

## Formato de resposta esperado
Antes de alterar qualquer arquivo: resumo do entendimento, stack identificada, arquitetura
encontrada, páginas protegidas, riscos, plano de implementação, arquivos que serão/não serão
alterados. Ao concluir: resumo das mudanças, antes/depois conceitual, componentes criados/
reutilizados, arquivos alterados, dependências adicionadas/removidas, testes executados,
resultado do build, validações responsivas/acessibilidade, confirmação de preservação de
login/cadastro, pendências reais, próximos passos.

## Primeiro passo real (quando esta tarefa for retomada)
Só auditoria + identificação de arquivos de login/cadastro + lista de arquivos protegidos +
análise de impacto do preset + plano detalhado + CLAUDE.md inicial + specs/agentes. **Nenhuma
alteração visual no primeiro passo.**
