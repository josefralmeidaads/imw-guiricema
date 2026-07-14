import { z } from 'zod'

// Header `X-Visitor-Id` (ver specs/visitor-identity.md) — UUID gerado e
// persistido no client (localStorage) de apps/site, usado para distinguir
// visitantes anônimos sem cookie (site/admin/api são subdomínios irmãos em
// produção). Formato validado aqui limita tamanho/shape de um header vindo
// de cliente não confiável — nunca usado para rejeitar a requisição, só
// para decidir se o valor é aproveitável (ver try-read-visitor-id.ts).
export const visitorIdHeaderSchema = z.string().uuid()
