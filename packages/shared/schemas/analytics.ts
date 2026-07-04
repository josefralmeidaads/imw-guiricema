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
