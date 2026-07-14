# Spec: Identidade de visitante anônimo (`X-Visitor-Id`)

## Objetivo

`apps/site` é 100% anônimo/sem estado hoje — sem cookie, sem session id, sem qualquer forma de
distinguir um visitante do outro entre requisições. Duas features novas precisam disso: analytics
enriquecido (visitantes únicos, ver `specs/analytics-engagement-tracking.md`) e curtidas/comentários
(anti-duplicidade de curtida, ver `specs/post-engagement.md`). Este spec cobre só a fundação
compartilhada: gerar/enviar um ID de visitante e o backend saber lê-lo — nada de regra de negócio
de analytics ou engagement aqui.

## Por que não cookie

Em produção, site/admin/api rodam em subdomínios irmãos (`imwguiricema.com.br`,
`admin.imwguiricema.com.br`, `api.imwguiricema.com.br` — ver `infra/Caddyfile`). Um cookie setado
por um não é lido pelo outro sem `Domain=.imwguiricema.com.br` explícito, o que não existe hoje (o
único cookie do sistema, `refresh_token` do admin, não usa esse compartilhamento). Gerar o ID no
próprio client e mandar via header evita essa complexidade inteira — não há problema de escopo de
domínio quando quem decide o valor é o JS do site, não o navegador.

## Frontend (`apps/site`)

- `src/lib/visitor-id.ts`: `getVisitorId(): string` — lê `localStorage['imw-visitor-id']`; se
  ausente, gera `crypto.randomUUID()` e persiste; memoiza em variável de módulo (não relê
  localStorage a cada chamada).
- Interceptor de request novo em `src/lib/api-client.ts` (primeiro interceptor do site — hoje é uma
  instância Axios "burra", sem interceptor nenhum): injeta `X-Visitor-Id: getVisitorId()` em toda
  chamada automaticamente.
- **Exceção conhecida**: `navigator.sendBeacon` (usado pelo beacon de tempo em página, ver
  `specs/site-analytics-instrumentation.md`) não aceita headers customizados — essa chamada
  específica não passa pelo interceptor e manda o `visitorId` no corpo em vez do header. Documentado
  aqui para não ser confundido com um padrão a espalhar.

## Backend (`apps/api`)

- `apps/api/src/shared-kernel/http/middlewares/try-read-visitor-id.ts` — clone estrutural de
  `try-authenticate.ts` (mesmo espírito: "nunca rejeita, só popula"). Lê `x-visitor-id`, valida com
  `visitorIdHeaderSchema` novo (`packages/shared/schemas/visitor.ts`, `z.string().uuid()` — já limita
  formato/tamanho contra header arbitrário vindo de cliente não confiável), popula
  `request.visitorId: string | null`. Header ausente ou malformado nunca vira 401/400 — vira `null`
  e a requisição segue normalmente.
- Extensão de tipos: `visitorId?: string | null` na declaração de módulo Fastify ao lado de onde
  `request.user` já é declarado (mesmo arquivo `../types` que `try-authenticate.ts` usa).

## Fora de escopo (este spec)

- Qualquer regra de negócio que USE o `visitorId` (contagem de únicos, toggle de curtida, etc.) —
  cada feature consumidora define sua própria regra no seu próprio spec.
- Rejeitar requisição por falta de `visitorId` — isso é decisão de cada rota específica que
  consome o valor (ex. curtir exige, tracking passivo não exige), não deste middleware.

## Critérios de aceite

- [ ] Duas chamadas do mesmo navegador (sem limpar localStorage) sempre mandam o mesmo `X-Visitor-Id`.
- [ ] Limpar o localStorage e recarregar gera um `visitorId` novo (limitação aceita por design — não
      é identidade estável entre navegadores/dispositivos nem sobrevive a limpeza de dados).
- [ ] Requisição sem header `X-Visitor-Id` → `request.visitorId === null`, nunca 401/400.
- [ ] Header malformado (não-UUID) → `request.visitorId === null`, nunca 401/400.
- [ ] Header UUID válido → `request.visitorId` populado com o valor exato.

Testes de integração do middleware em
`apps/api/src/shared-kernel/http/middlewares/try-read-visitor-id.spec.ts`.
