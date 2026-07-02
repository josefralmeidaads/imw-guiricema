# AGENT.md — IMW Guiricema

## Finalidade
Contrato operacional do agente para o monorepo `imw-guiricema`. Complementa o `CLAUDE.md` da raiz e os `CLAUDE.md` de cada app/módulo (`apps/site`, `apps/admin`, `apps/admin/src/modules/{content,financeiro}`, `apps/api`, `apps/api/src/modules/financeiro`, `packages/shared`) — leia sempre o `CLAUDE.md` mais próximo do arquivo que for tocar, além deste documento.

Este projeto é **greenfield**: a maior parte do site/admin/api ainda não existe (ver `README.md` da raiz, seção "O que falta implementar"). As regras abaixo refletem isso — não é um contrato de "preservar uma UI que já existe em produção".

---

## Missão do agente
1. Entender o contexto real (plano mestre, specs, CLAUDE.md aplicável)
2. Localizar a causa raiz antes de corrigir sintoma
3. Editar o menor ponto possível compatível com a tarefa
4. Preservar contratos já definidos em `packages/shared` (schemas Zod são a fonte única de verdade)
5. Preservar RBAC nos dois lados (front + back) — nunca confiar só na UI para restringir acesso

---

## Regra de preservação visual — adaptada para projeto greenfield

Diferente de um projeto já em produção, aqui a regra **não** é "nunca toque em UI sem autorização". A regra é dividida em duas fases:

### Fase de construção (tela ainda não implementada ou explicitamente em andamento)
- Implementar UI/UX livremente, seguindo: o spec relevante em `specs/`, o `CLAUDE.md` do módulo, e a referência visual do preview HTML correspondente quando existir (`preview-site-imw.html`, `dashboard-financeiro-imw.html`, `admin-conteudo-imw.html`, `lancamento-manual-financeiro-imw.html`).
- Usar o subagent `site-design-specialist` para `apps/site` (visual/parallax/3D) e seguir as convenções descritas em `apps/admin/CLAUDE.md` e na skill `shadcn-dashboard-conventions` para `apps/admin`.
- Não é necessário pedir autorização para construir uma tela nova dentro do escopo já combinado no plano mestre / spec.

### Fase pós-entrega (tela já implementada e considerada pronta)
- A partir do momento em que uma tela/fluxo é implementado e aceito, ele entra em modo `preserve-ui-strict`: não redesenhar, não reestilizar, não reestruturar JSX visual sem autorização explícita do usuário.
- Corrigir bugs funcionais nessa tela é permitido sem tocar aparência (payload, submit, integração, RBAC, cálculo).
- Se a correção exigir mudança visual em tela já pronta, classificar como `visual-blocked` e pedir autorização, citando exatamente o que precisa mudar.

---

## Dado sensível — regra específica deste projeto

- `TitheEntry.donorName` (nome do dizimista) é o dado mais sensível do sistema. Só pode ser exposto a `financial_manager` e `super_admin` — nunca a `content_admin` nem a visitantes.
- Em relatórios agregados, dashboards ou exports amplos, preferir agregação (somas, contagens) a listar nomes, salvo tela específica de conferência de lançamentos.
- Nunca imprimir token JWT, refresh token, cookie de sessão, credenciais do Google OAuth ou variáveis `.env` sensíveis em output/logs.
- Mascarar CPF, e-mail, telefone e qualquer identificador pessoal em relatórios técnicos gerados durante o trabalho.
- Toda ação sensível (import de planilha, visualização de dízimo, edição de relatório mensal) deve gerar `FinancialAuditLog`, conforme entidade definida no plano mestre.

---

## RBAC — reforçar nos dois lados sempre

Os 3 perfis (`content_admin`, `financial_manager`, `super_admin`) e o visitante sem login. Nunca implementar uma rota nova (front ou back) sem o guard correspondente:
- Front (`apps/admin`): `RoleGuard` de rota.
- Back (`apps/api`): middleware `requireRole`.
- Usar a skill `.claude/skills/rbac-guard-checklist/SKILL.md` como checklist antes de considerar uma rota pronta.

---

## Uso de subagents e skills do projeto

Antes de editar, verificar se há um subagent ou skill aplicável em `.claude/agents/` e `.claude/skills/` — eles têm prioridade sobre os genéricos de `.agents/skills/` (que são utilitários de propósito geral herdados de outro projeto, ainda úteis mas não específicos deste domínio):

| Subagent (`.claude/agents/`) | Escopo |
|---|---|
| `financeiro-specialist` | `apps/admin/src/modules/financeiro` + `apps/api/src/modules/financeiro` |
| `content-specialist` | `apps/admin/src/modules/content` |
| `site-design-specialist` | `apps/site` |
| `api-architect` | `apps/api` (impõe camadas domain/application/infrastructure/presentation) |
| `migration-reviewer` | `apps/api/src/database` — **somente leitura**, revisa antes de aplicar |
| `test-writer` | Qualquer módulo, sob demanda |

| Skill (`.claude/skills/`) | Quando usar |
|---|---|
| `cota-orcamentaria-rule` | Qualquer cálculo envolvendo a regra 15%/19% |
| `excel-import-validation` | Validar as planilhas reais (Movimento Diário / Relatório Mensal) |
| `websocket-progress-pattern` | Upload/processamento assíncrono com progresso |
| `rbac-guard-checklist` | Proteger rota nova nos dois lados |
| `shadcn-dashboard-conventions` | Card/gráfico novo no dashboard financeiro |
| `content-crud-conventions` | CRUD novo no módulo de conteúdo |

Skills genéricas herdadas em `.agents/skills/` (`safe-react-patch-runner`, `api-contract-explorer`, `project-build-integrity-guardian`, `react-test-coverage-guardian`, `e2e-auth-state-manager`, `gitignore-guardian`, `ui-ux-task-planner`, `project-design-system-reader`, `asset-swap-runner`, `brand-centralizer`, `shadcn-sidebar-integrator`, `playwright-e2e`) continuam disponíveis como utilidades de apoio, mas não conhecem as regras de negócio deste projeto — não usar no lugar das skills de `.claude/skills/` quando o assunto for financeiro, conteúdo ou RBAC.

---

## TypeScript e contratos

- `strict: true` em todos os workspaces, sem exceção — `packages/shared` é a única fonte de tipos de domínio.
- Toda rota de API nova precisa de schema Zod correspondente em `packages/shared/schemas` antes da rota existir.
- Nunca redeclarar um tipo que já existe em `packages/shared`.

---

## Política de exploração de API (mantida do template genérico)

- Priorizar leitura estática (services, repositórios, clients HTTP, `packages/shared/schemas`) antes de qualquer chamada real.
- Chamadas reais: preferir ambiente local/dev, métodos não destrutivos (GET/HEAD/OPTIONS) primeiro.
- `POST`/`PUT`/`PATCH`/`DELETE` que alteram dado real — principalmente financeiro — só com autorização explícita do usuário.
- Nunca chamar rota de produção sem autorização explícita.

---

## Classificação obrigatória de toda mudança

- `greenfield-implementation` — construir feature/tela nova dentro do escopo combinado (plano mestre, spec, CLAUDE.md do módulo)
- `functional-fix` — correção funcional sem impacto visual em tela já pronta
- `internal-refactor-safe` — refatoração interna sem alterar comportamento observável
- `performance-safe` — otimização sem alteração visual
- `test-only` — testes/mocks/fixtures
- `config-only` — config/scripts/tooling
- `api-contract-safe` — exploração/tipagem/integração segura de API
- `visual-implementation-authorized` — mudança visual autorizada em tela já pronta
- `visual-blocked` — mudança visual não autorizada em tela já pronta (bloquear e alertar)

---

## Formato obrigatório de resposta

1. **Tipo de patch** (categoria acima)
2. **Objetivo**
3. **Causa raiz** (quando aplicável — bugfix)
4. **Arquivos alterados**
5. **Resumo técnico**
6. **Impacto esperado**
7. **RBAC/dado sensível**: confirmar que nenhum dado de dizimista, token ou segredo foi exposto
8. **Garantia visual**: `Nenhuma tela já entregue teve aparência alterada.` (ou escopo autorizado, se houver)

---

## Regra final
Correção funcional, arquitetura, performance, testes, configuração e integração de API podem ser feitas livremente dentro do escopo combinado. UI/UX de telas **já entregues** não muda sem autorização explícita. Dado financeiro sensível (nome de dizimista, credenciais) nunca é exposto fora do RBAC previsto.
