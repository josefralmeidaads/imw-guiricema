# Spec: Analytics — visitantes únicos + cliques agregados

## Objetivo

`specs/analytics-backend.md` cobriu pageview + tempo em página, agregados por dia/path, sem
instrumentar o site nem expor tela nenhuma. Este spec estende o **backend** de analytics com duas
métricas novas pedidas para o dashboard admin (`specs/analytics-admin-dashboard.md`): quantos
visitantes distintos passaram por um path num dia, e o que foi mais clicado. Depende de
`specs/visitor-identity.md` (usa `request.visitorId`).

## Visitantes únicos

Continua sem log individual de sessão (privacy-friendly, mesmo espírito do módulo atual) — o que
muda é agregar **cardinalidade**, não uma lista de eventos.

- Redis SET `analytics:visitors:{date}|{path}`, membro = `visitorId`, TTL 3 dias (mesmo buffer do
  contador pendente existente).
- **Semântica diferente do contador de `visitCount`, e isso precisa ficar explícito no código**:
  `visitCount`/`totalTimeSeconds` são deltas puros — dá para deletar do Redis assim que somados no
  Postgres. Cardinalidade de um SET **não é somável entre janelas de drenagem**: se
  `GET /analytics/summary` for chamado 3× no mesmo dia e cada chamada apagasse o SET, o mesmo
  visitante seria recontado a cada nova leitura. Por isso a drenagem de únicos faz
  **upsert-REPLACE** do `SCARD` atual (não increment) e **não apaga o SET** — ele só expira sozinho
  via TTL depois que o dia fechou.
- Porta/adapter próprios: `UniqueVisitorCounterPort` (`domain/services`) +
  `RedisUniqueVisitorCounterAdapter` (`infrastructure/redis`) — não amontoar na
  `RedisVisitCounterAdapter` existente, que é sobre deltas.
- Migration aditiva: coluna nullable `unique_visitor_count` em `analytics_summary`.

## Cliques agregados

Dimensão diferente de `analytics_summary` (que é `userId + path`): um clique é `(path, label)`,
sempre anônimo por definição (site nunca autentica).

- Tabela nova `analytics_click_summary`: `id, path, label, date, click_count, created_at`. Índice
  único em `(path, label, date)`.
- Fluxo lazy-drain idêntico ao já existente: hash Redis
  `analytics:pending-click:{date}|{path}|{label}` (delta puro, seguro de deletar ao drenar),
  upsert-incremento no Postgres no momento da leitura.

## Migrations

Confirmar o número livre com `migration-reviewer` antes de fixar (a última hoje é
`1700000000011-CreateWebauthnCredentialTable.ts`):
- `1700000000012-AddUniqueVisitorCountToAnalyticsSummary.ts`
- `1700000000013-CreateAnalyticsClickSummaryTable.ts`

## Rotas/schemas (`packages/shared/schemas/analytics.ts`)

- `POST /analytics/track-click` — schema `trackClickSchema = { path, label }`. Mesmo
  `preHandler: [tryAuthenticate, tryReadVisitorId]` de `/analytics/track`. Sem RBAC.
- `GET /analytics/summary` — resposta estendida com `uniqueVisitorCount: number`.
  `GetAnalyticsSummaryUseCase` passa a drenar também o SET de únicos antes de ler (mesmo princípio:
  sempre agrega antes de servir).
- `GET /analytics/top-clicks` — novo, `requireRole('super_admin')`. Query `from`/`to`/`limit`.
  Resposta `{ path, label, clickCount }[]`, ordenado por `clickCount` desc.

## Fora de escopo (este spec)

- Instrumentar `apps/site` para chamar esses endpoints de verdade (`specs/site-analytics-instrumentation.md`).
- Tela admin (`specs/analytics-admin-dashboard.md`).
- Tracking por seção/scroll (IntersectionObserver) — só path fixo `/` e cliques em elementos
  explícitos por enquanto.

## Critérios de aceite

- [ ] Mesmo `visitorId` chamando `/analytics/track` 3× no mesmo path/dia → `uniqueVisitorCount: 1`.
- [ ] Dois `visitorId` distintos no mesmo path/dia → `uniqueVisitorCount: 2`.
- [ ] Duas leituras de `GET /analytics/summary` no mesmo dia, sem visitante novo entre elas →
      `uniqueVisitorCount` não duplica nem soma de novo (replace, não increment).
- [ ] `POST /analytics/track-click` duas vezes com o mesmo `path`+`label` no mesmo dia → uma linha em
      `analytics_click_summary` com `click_count: 2`.
- [ ] `GET /analytics/top-clicks` sem token → 401; com token de `content_admin`/`financial_manager` →
      403; com `super_admin` → 200.

Testes de integração em `apps/api/src/modules/analytics/presentation/routes/analytics.routes.spec.ts`
(estendendo os já existentes), mais teste unitário de domínio para a semântica replace-vs-increment.
