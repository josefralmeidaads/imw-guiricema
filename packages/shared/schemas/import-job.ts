import { z } from 'zod'

export const importJobTypeSchema = z.enum(['worship_service', 'monthly_report'])
export type ImportJobType = z.infer<typeof importJobTypeSchema>

export const importJobStatusSchema = z.enum([
  'queued',
  'processing',
  'done',
  'failed',
])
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
export type ImportJobStatusResponse = z.infer<
  typeof importJobStatusResponseSchema
>

// Resposta de POST /financeiro/imports. Duas formas possíveis (união
// discriminada por `duplicate`):
// - upload novo: 202 com só o jobId, front abre o WebSocket pra acompanhar.
// - arquivo já importado antes (mesmo file_hash — ver skill
//   excel-import-validation, idempotência): 200 avisando o usuário em vez de
//   reprocessar, já com o snapshot de status do job existente.
export const importJobUploadAcceptedSchema = z.object({
  duplicate: z.literal(false),
  jobId: z.string().uuid(),
})
export type ImportJobUploadAccepted = z.infer<
  typeof importJobUploadAcceptedSchema
>

export const importJobUploadDuplicateSchema =
  importJobStatusResponseSchema.extend({
    duplicate: z.literal(true),
  })
export type ImportJobUploadDuplicate = z.infer<
  typeof importJobUploadDuplicateSchema
>

export const importJobUploadResponseSchema = z.union([
  importJobUploadAcceptedSchema,
  importJobUploadDuplicateSchema,
])
export type ImportJobUploadResponse = z.infer<
  typeof importJobUploadResponseSchema
>
