import { z } from 'zod'

export const importJobTypeSchema = z.enum(['worship_service', 'monthly_report'])
export type ImportJobType = z.infer<typeof importJobTypeSchema>

export const importJobStatusSchema = z.enum(['queued', 'processing', 'done', 'failed'])
export type ImportJobStatus = z.infer<typeof importJobStatusSchema>

export const importJobErrorSchema = z.object({
  row: z.number().int().positive(),
  message: z.string(),
})

// Espelha a resposta de GET /financeiro/imports/:jobId/status — usado tanto
// pelo polling de fallback quanto pelo payload emitido via WebSocket
// (ver specs/upload-import-financeiro.md e a skill websocket-progress-pattern).
export const importJobStatusResponseSchema = z.object({
  id: z.string().uuid(),
  fileName: z.string(),
  importType: importJobTypeSchema,
  status: importJobStatusSchema,
  totalRows: z.number().int().min(0),
  processedRows: z.number().int().min(0),
  errorCount: z.number().int().min(0),
  errorLog: z.array(importJobErrorSchema).nullable(),
  finishedAt: z.coerce.date().nullable(),
})
export type ImportJobStatusResponse = z.infer<typeof importJobStatusResponseSchema>
