import { z } from 'zod'

// POST /analytics/track (ver specs/analytics-backend.md) — sem `timeSeconds` é
// um "page view" (visitCount += 1); com `timeSeconds` é um beacon de tempo em
// página (totalTimeSeconds += valor), normalmente disparado via
// navigator.sendBeacon no unload.
export const trackVisitSchema = z.object({
  path: z.string().min(1, 'path é obrigatório').max(500),
  timeSeconds: z.number().int().min(0).max(86_400).optional(),
})
export type TrackVisitDto = z.infer<typeof trackVisitSchema>

// GET /analytics/summary — filtro opcional por intervalo de datas (ISO
// yyyy-mm-dd) e por path exato.
export const analyticsSummaryQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  path: z.string().optional(),
})
export type AnalyticsSummaryQueryDto = z.infer<
  typeof analyticsSummaryQuerySchema
>

// POST /analytics/track-click (ver specs/analytics-engagement-tracking.md)
// — clique em elemento explícito de apps/site (path fixo + rótulo do
// elemento clicado), sempre anônimo por definição.
export const trackClickSchema = z.object({
  path: z.string().min(1, 'path é obrigatório').max(500),
  label: z.string().min(1, 'label é obrigatório').max(200),
})
export type TrackClickDto = z.infer<typeof trackClickSchema>

// GET /analytics/top-clicks — filtro opcional por intervalo de datas (ISO
// yyyy-mm-dd) e limite de linhas retornadas (default aplicado pelo
// repositório, não aqui).
export const topClicksQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
})
export type TopClicksQueryDto = z.infer<typeof topClicksQuerySchema>
