# Spec: Módulo `analytics` (backend)

## Objetivo
`AnalyticsSummaryEntity`/migration já existiam (ver `docs/00-plano-mestre-imw-guiricema.md`, seção 2), mas o módulo `apps/api/src/modules/analytics` estava vazio — nenhuma rota, nenhum use case. Este spec cobre só o **backend**: infraestrutura de tracking + agregação + leitura. Sem instrumentar `apps/site` pra chamar o beacon de verdade e sem tela nova em `apps/admin` ainda — ambos ficam para uma etapa futura, quando o contrato aqui já estiver estável.

## O que é rastreado
- **Visitantes anônimos de `apps/site`** — `userId: null` sempre (site nunca importa lógica de auth, ver `apps/site/CLAUDE.md`).
- **Uso interno do dashboard por usuário autenticado** (`content_admin`/`financial_manager`/`super_admin`) — `userId` preenchido, uma linha de resumo por usuário (não agregada entre usuários), útil como auditoria leve de uso interno.

Uma única rota de tracking atende os dois casos: se vier um Bearer token válido, popula `userId`; se não vier (ou vier inválido/expirado), trata como visitante anônimo — **nunca rejeita a chamada por causa do token** (rastrear tráfego não pode quebrar por causa de uma sessão expirada).

## Fluxo: bruto no Redis → agregação periódica → resumo durável no Postgres
Dado bruto de clique/tempo nunca vai direto pro Postgres a cada chamada (essa tabela não é feita pra alta frequência de escrita linha-a-linha). Fluxo:

1. `POST /analytics/track` (sem RBAC, mas com auth opcional — ver acima) incrementa um contador bruto no **Redis**, chave por `(date, userId ou "anon", path)`, TTL de 3 dias (buffer generoso pra sobreviver até a próxima agregação — perder um contador não-agregado por inatividade prolongada é aceitável pra uma feature de analytics, diferente de dado financeiro).
   - Corpo `{ path, timeSeconds? }`: sem `timeSeconds` = um "page view" (incrementa `visitCount` em 1). Com `timeSeconds` = um beacon de tempo em página (incrementa `totalTimeSeconds`, chamado normalmente via `navigator.sendBeacon` no unload — fora de escopo aqui, é o contrato que a instrumentação futura do site vai seguir).
2. **Agregação é preguiçosa (lazy), não um job agendado**: toda vez que `GET /analytics/summary` é chamado, ele primeiro drena TODOS os contadores pendentes do Redis (scan + delete) e faz upsert-incremento na tabela `analytics_summary` do Postgres, só então lê e devolve o resultado. Escolha deliberada pra v1: evita subir uma fila BullMQ + worker + job repetível só pra isso (infraestrutura desproporcional a uma leitura de baixa frequência, uso interno). Pode evoluir pra um job agendado depois sem mudar o contrato de leitura.
3. Upsert-incremento exige uma constraint única em `(user_id, path, date)` — como `user_id` é nullable e `NULL <> NULL` em unique constraint padrão do Postgres (cada linha anônima seria "distinta"), a constraint é um **índice único funcional** sobre `(COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid), path, date)`. Nova migration (`migration-reviewer` revisa antes de aplicar, ver `apps/api/CLAUDE.md`).

## Rotas
- `POST /analytics/track` — schema `trackVisitSchema` (`packages/shared/schemas/analytics.ts`). Sem RBAC (rota semi-pública), auth opcional via novo middleware `tryAuthenticate` (não rejeita se token ausente/inválido — diferente de `authenticate`, que sempre exige token).
- `GET /analytics/summary` — `requireRole('super_admin')` (dado de tráfego/uso interno é sensível o bastante pra ficar restrito, mesmo padrão de `financial_manager`/dado financeiro). Query opcional `from`/`to` (intervalo de datas) e `path` (filtro exato).

## Fora de escopo (este spec)
- Instrumentar `apps/site` pra chamar `POST /analytics/track` de verdade.
- Tela em `apps/admin` pra visualizar os números.
- Job agendado (BullMQ repeatable) — a agregação lazy no `GET` cobre a v1.

## Critérios de aceite
- [ ] `POST /analytics/track` sem header Authorization → 202, incrementa contador Redis com `userId: null`
- [ ] `POST /analytics/track` com Bearer token válido → incrementa contador Redis com o `userId` do token
- [ ] `POST /analytics/track` com Bearer token inválido/expirado → 202 (nunca 401), trata como anônimo
- [ ] `GET /analytics/summary` sem token → 401; com token de `content_admin`/`financial_manager` → 403; com `super_admin` → 200
- [ ] Duas chamadas de `POST /analytics/track` pro mesmo `path`+dia (mesmo usuário ou ambas anônimas) seguidas de um `GET /analytics/summary` → uma única linha com `visitCount: 2`, nunca duas linhas duplicadas
- [ ] Visitante anônimo e usuário autenticado no mesmo `path`+dia → duas linhas distintas (nunca somadas na mesma)

Testes de integração em `apps/api/src/modules/analytics/presentation/routes/analytics.routes.spec.ts`, mesmo padrão `buildTestApp` + fakes em memória já usado nos outros módulos.
