# apps/api — Backend Fastify

## Stack
Fastify + TypeScript estrito + TypeORM + PostgreSQL + Redis (cache + BullMQ) + Multer + JWT + Google OAuth. Logging: pino. Docs: `@fastify/swagger` + `@fastify/swagger-ui`. Segurança: `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cors`.

## Arquitetura — Clean Architecture por módulo
Todo módulo de negócio (`auth`, `posts-events`, `uploads`, `financeiro`, `analytics`, `escalacoes`) segue as mesmas 4 camadas:

```
domain/        → entidades, value objects, regras de negócio puras, interfaces de repositório
application/   → use cases (orquestram domain + infra via interface, nunca direto)
infrastructure/→ TypeORM, Redis, filas, parsers de arquivo, providers externos
presentation/  → controllers Fastify, rotas, middlewares
```

## Regras (não-negociáveis)
- Controllers **não acessam TypeORM diretamente** — sempre via repository interface do `domain`, implementada em `infrastructure`.
- Regra de negócio nunca vaza pro controller. Se uma regra precisa ser testada sem banco, ela pertence ao `domain`.
- Toda entrada de rota (body, query, params) validada com schema Zod de `packages/shared/schemas` **antes** de chegar no controller — via `fastify-type-provider-zod`.
- Toda rota financeira exige middleware `requireRole('financial_manager')` — nunca confiar só no guard do front.
- Rotas de `escalacoes` têm RBAC assimétrico entre leitura e escrita (leitura aceita `user_music` além de `content_admin`/`super_admin`; escrita não) — ver `apps/api/src/modules/escalacoes/CLAUDE.md`.
- Upload/processamento pesado (planilha) nunca processa de forma síncrona na request — sempre via fila BullMQ, progresso via WebSocket.
- `strict: true` no `tsconfig.json` — sem exceção, sem `any` implícito.

## Capacidades técnicas genéricas em `shared-kernel/`
Além de erros/middlewares HTTP, `shared-kernel/services` guarda ports técnicos reaproveitáveis por mais de um módulo (ex.: `WhatsAppSenderPort`, implementação real `shared-kernel/infrastructure/twilio-whatsapp.adapter.ts` — ver a skill `whatsapp-schedule-notification`). A composição da mensagem/regra de negócio de quem usa a capacidade continua no módulo dono (hoje só `escalacoes`) — `shared-kernel` nunca decide O QUE mandar, só COMO mandar.

## Observabilidade e confiabilidade
- Logging estruturado com `requestId` correlacionando toda a cadeia de uma requisição.
- Error handler global mapeando exceções de domínio para status HTTP corretos, nunca vazando stack trace em produção.
- Rota `/health` checando Postgres e Redis, usada pelo Docker/CI.
- Testes: Vitest, com a camada `domain` coberta por testes unitários puros (sem mock de banco).
