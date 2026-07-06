# Plano mestre — IMW Guiricema

Este documento reúne: (1) a divisão final do monorepo, (2) as entidades do banco, (3) o checklist de CLAUDE.md / skills / agents / subagents / specs, e (4) o prompt passo a passo pra gerar o projeto inteiro com o Claude. Os documentos anteriores (`arquitetura-imw-guiricema.md` e `upload-download-websocket-imw.md`) continuam valendo como detalhamento — este aqui é o "mapa" que amarra tudo.

---

## 1. Divisão final do monorepo

```
imw-guiricema/
├── CLAUDE.md
├── apps/
│   ├── site/        → vitrine pública (parallax, carousel, notícias/eventos)
│   ├── admin/        → login + dashboard (conteúdo + financeiro, RBAC)
│   └── api/          → Fastify + TypeORM + Postgres + Redis/BullMQ + WS
├── packages/
│   ├── shared/        → schemas Zod + tipos compartilhados (contrato FE↔BE)
│   └── ui-kit/        → componentes Shadcn reaproveitados entre site e admin (opcional)
├── .claude/
│   ├── agents/        → subagents do projeto (escopo: raiz, mas cada um restrito por tools/paths)
│   └── skills/        → skills reutilizáveis específicas do projeto
└── specs/             → um spec por feature, escrito antes de implementar
```

Cada pasta com `CLAUDE.md` próprio já foi detalhada no documento de arquitetura (seção 7). Resumo de onde cada um vive:

| Local | Carrega quando |
|---|---|
| `imw-guiricema/CLAUDE.md` | Sempre, no início da sessão |
| `apps/site/CLAUDE.md` | Ao mexer em arquivos de `apps/site` |
| `apps/admin/CLAUDE.md` | Ao mexer em arquivos de `apps/admin` |
| `apps/api/CLAUDE.md` | Ao mexer em arquivos de `apps/api` |
| `packages/shared/CLAUDE.md` | Ao mexer em arquivos de `packages/shared` |

---

## 2. Entidades principais (TypeORM)

> Revisado a partir das duas planilhas reais da igreja (`relatorio_financeiro_imw_guiricema.xlsx` e `movimento_diario_culto_guiricema.xlsx`). O modelo financeiro abaixo substitui a versão genérica anterior — a igreja já tem dois formatos de controle bem definidos, e o sistema deve espelhar exatamente esses dois níveis: **lançamento por culto** (granular, diário) e **relatório mensal** (consolidado).

```ts
// User
id, name, email (unique), passwordHash (nullable — null se só login Google),
googleId (nullable, unique), role: 'content_admin' | 'financial_manager' | 'super_admin',
isActive, lastLoginAt, createdAt, updatedAt

// Post  (cobre notícia e evento — mesmo formato, campo `type` diferencia)
id, type: 'news' | 'event', title, subtitle, description,
coverImageUrl, eventDate (nullable), eventLocation (nullable),
status: 'draft' | 'published', publishedAt (nullable),
authorId → User, createdAt, updatedAt

// CarouselImage  (imagens que alimentam o carousel da home)
id, imageUrl, caption (nullable), linkedPostId (nullable → Post),
order, isActive, createdAt

// ---- Módulo financeiro (modelado a partir das planilhas reais) ----

// WorshipService  (espelha a aba "Movimento Diário" — um registro por culto)
id, serviceDate,
offeringsCulto, offeringsSpecial, offeringsConstruction,
offeringsMissions, offeringsOther,            // os 5 tipos de oferta da planilha
totalOfferings (calculado),
totalTithes (calculado a partir de TitheEntry),
totalExpenses (calculado a partir de ServiceExpense),
netTotal (calculado = ofertas + dízimos - despesas),
importJobId (nullable → ImportJob), createdById → User, createdAt

// TitheEntry  (linha "DÍZIMOS ENVELOPE" — um por dizimista, dado sensível)
id, worshipServiceId → WorshipService,
donorName, rol (matrícula do membro, nullable), amount, createdAt
// Acesso restrito: nome do dizimista só é exposto a financial_manager /
// super_admin. Em qualquer relatório agregado ou export amplo, considerar
// agregação (não listar nomes) — ver seção de regras de negócio abaixo.

// ServiceExpense  (linhas "DESPESAS" do movimento diário)
id, worshipServiceId → WorshipService,
description, expenseDate, amount, createdAt

// MonthlyReport  (espelha a aba "Relatorio" — fechamento mensal)
id, month (1-12), year,
previousBalance,                              // SALDO ANTERIOR
tithesTotal, offeringsTotal, specialOfferingTotal, missionsOfferingTotal,
totalIncome (calculado = soma das entradas + previousBalance),
expenseBreakdown (jsonb: lightBill, pastoralSubsidy, pastoralCaw, pastoralInss,
  pastoralGas, pastoralAnuenio11, pastoralExpedient10, missionaryOffering,
  constructionMaterials, water, internet, others),
budgetQuoteRate (0.15 | 0.19 — calculado, ver regra abaixo),
budgetQuoteAmount (calculado),
totalExpenses (calculado = soma do breakdown + cota),
finalBalance (calculado = totalIncome - totalExpenses),
generatedFrom: 'manual' | 'aggregated_from_services',
treasurerSignedAt (nullable), pastorSignedAt (nullable),
importJobId (nullable → ImportJob), createdAt

// ImportJob  (cada upload de planilha)
id, fileName, importType: 'worship_service' | 'monthly_report',
status: 'queued' | 'processing' | 'done' | 'failed',
totalRows, processedRows, errorCount, errorLog (jsonb, nullable),
uploadedById → User, createdAt, finishedAt (nullable)

// FinancialAuditLog
id, userId → User, action (ex: "import_created", "tithe_entry_viewed"),
details (jsonb), createdAt

// RefreshToken
id, userId → User, tokenHash, expiresAt, revoked, createdAt

// AnalyticsSummary  (agregado periodicamente a partir do Redis — não bruto)
id, userId (nullable — anônimo para visitantes), path, visitCount,
totalTimeSeconds, date, createdAt
```

### Regra de negócio real: Cota Orçamentária

Extraída diretamente da planilha (`Relatorio!instruções`):

```ts
// domain/financeiro/calcularCotaOrcamentaria.ts
function calcularCotaOrcamentaria(dizimos: number, ofertas: number) {
  const base = dizimos + ofertas
  const rate = base > 10_000 ? 0.19 : 0.15
  return { rate, amount: round2(base * rate) }
}
```

Essa é uma função de domínio pura (sem dependência de framework/banco) — ótimo candidato a teste unitário isolado, e é exatamente o tipo de regra que deveria ficar em `apps/api/src/modules/financeiro/domain`, não espalhada em controller.

### `MonthlyReport` deve poder ser gerado automaticamente

A grande vantagem de digitalizar é o tesoureiro não preencher o relatório mensal à mão de novo: com os `WorshipService` do mês já lançados (ofertas + dízimos), o sistema soma tudo, aplica `calcularCotaOrcamentaria`, e gera o `MonthlyReport` com `generatedFrom: 'aggregated_from_services'` — o tesoureiro só revisa e lança as despesas administrativas (luz, subsídio pastoral etc., que não vêm do culto) antes de assinar.

### Observações gerais
- `Post` unificado evita duplicar CRUD de notícia e evento — o front decide o layout pelo `type`, mas é a mesma entidade, mesma rota base (`/posts?type=event`).
- `TitheEntry` carrega nome do dizimista — é o único dado realmente sensível do sistema. Vale considerar criptografia em repouso desse campo específico, além do RBAC já previsto.
- `AnalyticsSummary` é o que persiste — dado bruto de clique/tempo fica só no Redis com TTL curto (ver doc de arquitetura, seção 5).

---

## 3. Checklist — Skills, CLAUDE.md, Specs, Agents/Subagents

### TypeScript estrito em tudo

Decisão de projeto: `strict: true` no `tsconfig.json` de **todos** os workspaces (site, admin, api, shared), sem exceção, mais:
- `noUncheckedIndexedAccess: true` — evita acessar array/objeto sem checar `undefined`, importante em código que soma totais financeiros.
- `exactOptionalPropertyTypes: true` — relevante nos DTOs de `MonthlyReport`/`WorshipService`, onde campo ausente ≠ campo `undefined` explícito.
- `packages/shared` é a única fonte de tipos de domínio (`User`, `Post`, `WorshipService`, `MonthlyReport`...) — front e back importam de lá, nunca redeclaram.
- Zod já cobre validação runtime; tipos TS vêm de `z.infer`, então schema e tipo nunca divergem.
- `tsconfig.json` base em `packages/tsconfig/` (ou na raiz) estendido por cada app — evita configuração duplicada e divergente.

### CLAUDE.md — granularidade revisada (8 arquivos)

Com o módulo financeiro crescendo em detalhe e o módulo de conteúdo ganhando CRUD completo, vale um CLAUDE.md a mais por dentro de cada um — cada um carrega só quando se mexe naquela pasta específica:

- [ ] raiz
- [ ] `apps/site/CLAUDE.md` — convenções de design, performance, parallax/3D
- [ ] `apps/admin/CLAUDE.md` — convenções gerais do dashboard (layout, RoleGuard, Shadcn)
- [ ] `apps/admin/src/modules/content/CLAUDE.md` — regras de CRUD de posts/eventos/carousel (draft→published, ordenação do carousel, upload de imagem)
- [ ] `apps/admin/src/modules/financeiro/CLAUDE.md` — regras de exibição de dado sensível (dizimista), formatação monetária BR, filtros
- [ ] `apps/api/CLAUDE.md` — convenções gerais de Clean Architecture
- [ ] `apps/api/src/modules/financeiro/CLAUDE.md` — a regra da cota orçamentária, formato exato das duas planilhas, idempotência de import
- [ ] `packages/shared/CLAUDE.md` — contrato compartilhado

### Skills do projeto (`.claude/skills/`)
- [ ] **excel-import-validation** — regras pra validar as duas planilhas reais (Movimento Diário e Relatório Mensal): colunas esperadas, categorias válidas, o que fazer com linha em branco/inválida
- [ ] **cota-orcamentaria-rule** — a regra de negócio (15%/19% sobre dízimos+ofertas, limite R$10.000) documentada com exemplos numéricos reais, pra qualquer subagent implementar sem reinventar
- [ ] **websocket-progress-pattern** — padrão de upload/processamento em duas fases
- [ ] **rbac-guard-checklist** — passo a passo pra proteger uma rota nova nos dois lados
- [ ] **shadcn-dashboard-conventions** — como montar um card/gráfico novo seguindo o padrão visual (bordas, espaçamento, paleta) do dashboard financeiro
- [ ] **content-crud-conventions** — padrão de formulário + tabela + diálogo de confirmação pra qualquer CRUD novo no módulo de conteúdo (consistência entre posts, eventos, carousel)

### Subagents (`.claude/agents/`)
- [ ] **financeiro-specialist** — `tools: Read, Edit, Bash`, escopo `apps/admin/src/modules/financeiro` + `apps/api/src/modules/financeiro`. Carrega as skills `excel-import-validation` e `cota-orcamentaria-rule` automaticamente.
- [ ] **content-specialist** — `tools: Read, Edit`, escopo `apps/admin/src/modules/content`. Carrega `content-crud-conventions`.
- [ ] **site-design-specialist** — `tools: Read, Edit`, escopo `apps/site`. Usa a skill `frontend-design` como referência de qualidade visual para parallax/3D/animações.
- [ ] **api-architect** — `tools: Read, Edit, Grep`, escopo `apps/api`. Impõe as camadas domain/application/infrastructure/presentation, recusa atalhos.
- [ ] **migration-reviewer** — `tools: Read, Grep`, **somente leitura**, escopo `apps/api/src/database`. Revisa migrations antes de aplicar, nunca edita.
- [ ] **test-writer** — `tools: Read, Edit, Bash`, sem escopo fixo (acionado sob demanda). Escreve testes Vitest para qualquer módulo, com foco em regras de domínio puras (ex: `calcularCotaOrcamentaria`) e nos contratos de `packages/shared`.

### Specs (`specs/`) — um documento curto antes de implementar cada feature grande
- [ ] `specs/auth-rbac.md` — os 3 perfis, fluxo JWT + Google OAuth, refresh token
- [ ] `specs/upload-import-financeiro.md` — formato exato das duas planilhas, fluxo WebSocket (já coberto em `upload-download-websocket-imw.md`)
- [ ] `specs/cota-orcamentaria.md` — a regra de negócio isolada, com casos de teste (base = R$9.999 → 15%; base = R$10.001 → 19%; base = R$10.000 exato → 15%, já que a regra é "acima de", não "a partir de")
- [ ] `specs/posts-eventos-crud.md` — regras de publicação, rascunho vs. publicado, exclusão (soft delete x hard delete), reordenação do carousel
- [ ] `specs/dashboard-financeiro-filtros.md` — regras de filtro por dia/mês/ano, comparativo mês a mês e ano a ano

---

## 4. Backend caprichado — o que entra além do CRUD básico

Pedido explícito de "backend caprichado": isso é o que diferencia uma API que só salva no banco de uma que é confiável em produção pra uma igreja que depende dela pra prestação de contas.

- **Logging estruturado**: `pino` (já é o logger nativo do Fastify) com `requestId` correlacionando toda a cadeia de logs de uma mesma requisição — essencial pra depurar um import de planilha que falhou.
- **Validação de entrada centralizada**: todo schema Zod de `packages/shared` plugado no Fastify via `fastify-type-provider-zod` — corpo, query e params validados antes de chegar no controller, com erro 400 padronizado.
- **Tratamento de erro centralizado**: um `error handler` global que mapeia exceções de domínio (ex: `CotaOrcamentariaInvalidaError`) para o status HTTP certo, nunca vazando stack trace em produção.
- **Documentação automática**: `@fastify/swagger` + `@fastify/swagger-ui` gerando OpenAPI a partir dos mesmos schemas Zod — documentação nunca fica desatualizada porque é o mesmo contrato usado na validação.
- **Segurança básica**: `@fastify/helmet` (headers), `@fastify/rate-limit` (login e upload), `@fastify/cors` configurado explicitamente para os domínios do site/admin.
- **Idempotência de import**: cada `ImportJob` guarda um hash do arquivo — se o mesmo arquivo for enviado duas vezes, o sistema avisa em vez de duplicar lançamentos.
- **Soft delete em Post/CarouselImage**: campo `deletedAt` em vez de exclusão física — permite "desfazer" exclusão de notícia/evento publicado por engano.
- **Testes**: Vitest no backend, com a camada `domain` (cota orçamentária, cálculo de totais) coberta por testes unitários puros — sem mock de banco, porque a regra não depende de banco.
- **Health check**: rota `/health` checando conexão com Postgres e Redis, usada pelo Docker/CI pra saber se o container subiu de verdade antes de liberar tráfego.

---

## 5. Stack final consolidada — ícones, estado, dados e infraestrutura

### Ícones
- **Lucide** (`lucide-react` no front). Padronizar tamanho (`size={18}` em ações de tabela, `size={20}` em nav, `size={16}` em badges/inline) e `strokeWidth={1.75}` em todo o projeto — não misturar espessuras.

### Gerenciamento de estado no front — três ferramentas, três responsabilidades diferentes
Usar as três é redundante se elas não tiverem escopo bem definido. A divisão:

| Ferramenta | Para quê | Exemplo neste projeto |
|---|---|---|
| **`useContext`** | Dado estático/pouco mutável, injetado uma vez, lido em qualquer profundidade | `AuthContext` (usuário logado, role), `ThemeContext` |
| **Zustand** | Estado de UI local ao app, mutação frequente, sem necessidade de DevTools/histórico | Estado do Sheet lateral (aberto/fechado), progresso de upload em andamento, filtros de tabela ativos |
| **Redux Toolkit** | Estado de domínio compartilhado entre módulos, que se beneficia de DevTools/time-travel para depuração | Fila de `ImportJob` em andamento (pode ter vários simultâneos, cada um com progresso via WS). *Nota pós-implementação:* o wizard de lançamento manual (Formulário A/B) foi cogitado aqui mas acabou implementado só com React Hook Form + estado local — nenhum outro componente distante precisa ler esse estado, então Redux seria over-engineering (ver regra prática logo abaixo). |

Regra prática: se dá pra resolver com `useState` local ou Zustand, não usar Redux "porque sim". Redux entra só onde múltiplos componentes distantes precisam reagir ao mesmo estado de forma previsível e você quer inspecionar transições no DevTools (ex: depurar por que um import travou em 80%).

- **Axios**: usado no front (todas as chamadas HTTP para `apps/api`) **e** no backend, para chamadas HTTP de saída que o próprio `apps/api` precisa fazer (troca de código por token no fluxo Google OAuth, eventuais webhooks/integrações futuras) — evita ter `fetch` num lugar e `axios` em outro dentro do mesmo backend.

### Estados de UI obrigatórios em toda tela com dado assíncrono
Todo componente que busca dado (tabela de posts, lançamentos financeiros, dashboard) implementa os 3 estados, sem exceção:
- **Skeleton** — enquanto carrega (Shadcn `Skeleton`, no formato exato do conteúdo final: linhas de tabela viram skeleton de linha, card vira skeleton de card — nunca um spinner genérico substituindo uma tabela).
- **Empty state** — lista vazia de verdade (0 resultados), com ícone (Lucide `Inbox` ou similar), mensagem específica ao contexto ("Nenhum evento publicado ainda" ≠ "Nenhum resultado para esse filtro") e, quando fizer sentido, um CTA (“+ Criar primeiro evento”).
- **Fallback de erro** — falha de rede/API, com mensagem clara e ação de retry — nunca uma tela em branco ou um erro técnico cru.

### Backend — confirmando a stack
Fastify + TypeORM + PostgreSQL, com:
- **Migrations**: TypeORM CLI (`typeorm migration:generate` / `migration:run`), nunca `synchronize: true` fora do ambiente local — schema de produção muda só por migration versionada.
- **Seeds**: script separado (`apps/api/src/database/seeds/`) para popular ambiente de desenvolvimento — usuários de cada perfil (`content_admin`, `financial_manager`, `super_admin`), alguns posts/eventos de exemplo, e um `WorshipService`/`MonthlyReport` de exemplo com os números reais de fev/2026 (os mesmos das planilhas), pra qualquer dev novo já ver o dashboard financeiro populado sem precisar importar nada.
- **Docker**: `docker-compose.yml` com Postgres e Redis em imagens **bitnami**, mais os 3 apps (site, admin, api) cada um com Dockerfile próprio multi-stage.

---


## 6. Prompt passo a passo para gerar o projeto com o Claude

Use isso como roteiro de sessões no Claude Code — cada bloco é um prompt separado, na ordem. Cole o conteúdo dos dois documentos anteriores como contexto nas etapas relevantes (ou referencie os arquivos se já estiverem no repo).

**Passo 0 — Esqueleto do monorepo**
```
Crie a estrutura de pastas de um monorepo chamado imw-guiricema usando
turborepo + npm workspaces, com apps/site, apps/admin, apps/api e
packages/shared, conforme a estrutura abaixo: [cole a seção 1 deste documento].
Crie os arquivos CLAUDE.md de cada pasta com o conteúdo dos templates
em anexo [cole a seção 7 do doc de arquitetura]. Não implemente nada de
lógica ainda, só a estrutura e os package.json de cada workspace.
```

**Passo 1 — packages/shared**
```
Em packages/shared, crie os schemas Zod e tipos para: User, Post,
CarouselImage, ImportJob, FinancialTransaction. Use a definição de
entidades abaixo como referência: [cole a seção 2 deste documento].
```

**Passo 2 — apps/api: estrutura Clean Architecture**
```
Em apps/api, configure Fastify + TypeORM + PostgreSQL. Crie os módulos
auth, posts-events, uploads, financeiro e analytics, cada um com as
camadas domain/application/infrastructure/presentation, conforme
descrito em apps/api/CLAUDE.md. Ainda não implemente as rotas, só as
pastas e interfaces base de repositório de cada módulo.
```

**Passo 3 — Entidades e migrations**
```
Crie as entidades TypeORM em apps/api/src/database/entities baseado
na seção 2 deste documento, e gere a migration inicial.
```

**Passo 4 — Auth + RBAC**
```
Implemente o módulo auth: login local (JWT), login Google OAuth,
refresh token, e middleware requireRole para proteger rotas por perfil
(content_admin, financial_manager, super_admin). Escreva antes um
spec curto em specs/auth-rbac.md descrevendo o fluxo, e implemente
conforme o spec.
```

**Passo 5 — Upload/import financeiro + WebSocket**
```
Implemente o fluxo de upload e processamento de planilha financeira
descrito no documento [cole upload-download-websocket-imw.md inteiro
ou referencie o arquivo]. Inclua o gateway WebSocket, a fila BullMQ,
e o worker de processamento.
```

**Passo 6 — apps/site**
```
Use a subagent site-design-specialist para apps/site. Implemente a
home pública com hero parallax, carousel de eventos e listagem de
notícias, seguindo a direção visual do preview em anexo [cole/anexe
o HTML de preview gerado nesta conversa]. Stack: React + Vite +
Tailwind + Shadcn.
```

**Passo 7 — apps/admin**
```
Implemente apps/admin: tela de login, dashboard com RoleGuard,
módulo de conteúdo (CRUD de posts/eventos com upload de imagem) e
módulo financeiro (upload de planilha com progresso em tempo real,
dashboards Recharts com filtro por dia/mês/ano e comparativo).
Use lucide-react para ícones, useContext para AuthContext, Zustand
para estado de UI local (Sheets, filtros) e Redux Toolkit para a
fila de ImportJob em andamento. Toda tela com dado assíncrono
implementa skeleton, empty state e fallback de erro.
```

**Passo 7.1 — Lançamento manual financeiro (CRUD)**
```
Implemente o Formulário A (Lançamento de Culto) e o Formulário B
(Relatório Mensal) descritos em specs/lancamento-manual-financeiro.md,
dentro de apps/admin/src/modules/financeiro, com CRUD completo
(criar/editar/excluir, soft delete). Use os use cases já existentes em
apps/api/src/modules/financeiro/application/use-cases — o schema Zod
de packages/shared/schemas/financeiro.ts valida tanto este formulário
quanto o resultado da importação de planilha.
```

**Passo 8 — Banco, migrations, seeds e Docker**
```
Configure TypeORM com PostgreSQL (sem synchronize em nenhum ambiente
além do local). Gere a migration inicial a partir das entidades.
Crie um seed (apps/api/src/database/seeds) populando: um usuário de
cada perfil (content_admin, financial_manager, super_admin), alguns
posts/eventos de exemplo, e um WorshipService + MonthlyReport de
exemplo com os números reais de fevereiro/2026 usados no planejamento
deste projeto. Crie os Dockerfiles de cada app e o docker-compose.yml
com Postgres e Redis em imagens bitnami.
```

**Passo 9 — CI/CD**
```
Crie os workflows de GitHub Actions com path filters: mudança em
packages/shared dispara build de site+admin+api; mudanças isoladas
só do app afetado.
```

**Passo 10 — Subagents, skills e specs do projeto**
```
Crie os subagents financeiro-specialist, content-specialist,
site-design-specialist, api-architect, migration-reviewer e
test-writer em .claude/agents/, as skills cota-orcamentaria-rule,
excel-import-validation, websocket-progress-pattern,
rbac-guard-checklist, shadcn-dashboard-conventions e
content-crud-conventions em .claude/skills/, e os specs listados na
seção 3 em specs/ — conforme descrito neste documento. (Se você já
recebeu o arquivo imw-guiricema-monorepo.zip, esses arquivos já
existem prontos — pule este passo e vá direto para o Passo 0 do zip.)
```

---

## 7. Sobre salvar esta conversa

Esta conversa já fica salva automaticamente no seu histórico do Claude e pode ser encontrada depois (eu mesmo consigo buscar conversas passadas se você perguntar algo como "o que decidimos sobre o monorepo da igreja"). Os três documentos gerados aqui ficam disponíveis pra download — vale levá-los pro repositório do projeto (ex: numa pasta `docs/`) assim que criar o monorepo, pra servirem de referência junto com os CLAUDE.md e specs.
