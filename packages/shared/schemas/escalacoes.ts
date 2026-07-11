import { z } from 'zod'

/** Ver specs/escalacoes-midia-rodizio.md — este schema valida tanto uma
 *  linha gerada automaticamente pelo rodízio quanto um lançamento manual;
 *  a única diferença observável entre as duas origens é o campo `source`,
 *  que o backend decide, nunca o cliente. */

export const scheduleFunctionSchema = z.enum([
  'media_projection',
  'media_stories',
])
export type ScheduleFunction = z.infer<typeof scheduleFunctionSchema>

export const scheduleAssignmentSourceSchema = z.enum([
  'generated',
  'manual',
  'imported',
])
export type ScheduleAssignmentSource = z.infer<
  typeof scheduleAssignmentSourceSchema
>

/** Ver specs/escalacoes-midia-rodizio.md, "Capacidade por pessoa" — restringe
 *  o pool de candidatos de cada função no rodízio automático. */
export const scheduleFunctionCapabilitySchema = z.enum([
  'both',
  'projection_only',
  'stories_only',
])
export type ScheduleFunctionCapability = z.infer<
  typeof scheduleFunctionCapabilitySchema
>

export const createScheduleAssignmentSchema = z.object({
  serviceDate: z.coerce.date(),
  function: scheduleFunctionSchema,
  userId: z.string().uuid('Selecione uma pessoa'),
})
export type CreateScheduleAssignmentDto = z.infer<
  typeof createScheduleAssignmentSchema
>

export const updateScheduleAssignmentSchema =
  createScheduleAssignmentSchema.partial()
export type UpdateScheduleAssignmentDto = z.infer<
  typeof updateScheduleAssignmentSchema
>

export const scheduleCapabilityAssignmentSchema = z.object({
  userId: z.string().uuid(),
  capability: scheduleFunctionCapabilitySchema,
})
export type ScheduleCapabilityAssignment = z.infer<
  typeof scheduleCapabilityAssignmentSchema
>

// Pareamento inicial opcional (ver spec, "Pareamento inicial"): o editor
// escolhe quem faz Projeção e quem faz Stories em N rodadas do mês gerado
// (`initialPairingRoundCount`), espalhadas uniformemente pelo mês — não um
// bloco consecutivo a partir da 1ª. Nas rodadas de folga entre uma aparição
// e outra da dupla, o rodízio automático decide normalmente (recência +
// anti-repetição + PRNG seedado), sem mais nenhum caso especial. Nunca fixa
// a pessoa na função o mês inteiro.
export const scheduleInitialPairingSchema = z
  .object({
    media_projection: z.string().uuid(),
    media_stories: z.string().uuid(),
  })
  .refine((pairing) => pairing.media_projection !== pairing.media_stories, {
    message: 'Projeção e Stories precisam ser pessoas diferentes',
  })
export type ScheduleInitialPairing = z.infer<
  typeof scheduleInitialPairingSchema
>

export const generateMonthlyScheduleSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  // Capacidade de cada user_music confirmada pelo editor no passo prévio à
  // geração (ver spec, "Capacidade por pessoa") — o backend faz upsert dessas
  // antes de rodar o algoritmo. Default 'both' pra quem não vier na lista.
  capabilities: z.array(scheduleCapabilityAssignmentSchema).default([]),
  // Datas de sábado excepcionais (ex.: culto especial) — cada uma vira uma
  // linha extra na rodada da semana correspondente, sem afetar quem foi
  // escalado (ver spec, "Sábado excepcional").
  extraSaturdayDates: z.array(z.coerce.date()).default([]),
  // true = exclui (soft delete) TODAS as linhas já existentes daquele mês
  // (qualquer função/origem) antes de gerar de novo, em vez de retornar 409
  // (ver spec, "Regenerar sobrescrevendo"). Ação explícita e opt-in — nunca
  // o comportamento default.
  overwrite: z.boolean().default(false),
  // Opcional — ver scheduleInitialPairingSchema acima.
  initialPairing: scheduleInitialPairingSchema.optional(),
  // Em quantas rodadas do mês a dupla de `initialPairing` aparece — default
  // 1 (só a 1ª rodada, comportamento original). As rodadas ficam
  // espalhadas uniformemente pelo mês (nunca um bloco consecutivo a partir
  // da 1ª), com o rodízio automático cobrindo as rodadas de folga entre uma
  // aparição e outra. Sem efeito se `initialPairing` não for informado. Ver
  // spec, "Pareamento inicial".
  initialPairingRoundCount: z.number().int().min(1).max(12).default(1),
})
export type GenerateMonthlyScheduleDto = z.infer<
  typeof generateMonthlyScheduleSchema
>

/** Resposta de GET .../eligible-users — pessoas elegíveis pro pool, com a
 *  capacidade atual (persistida da última geração, ou 'both' default). */
export const eligibleScheduleUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  capability: scheduleFunctionCapabilitySchema,
})
export type EligibleScheduleUserDto = z.infer<typeof eligibleScheduleUserSchema>

/** Query de filtro mês/ano — mesmo formato de `monthYearQuerySchema`
 * (financeiro.ts), duplicado deliberadamente: módulos de domínios diferentes
 * não compartilham schema entre si, só o formato coincide (ver
 * packages/shared/CLAUDE.md). */
export const scheduleMonthYearQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
})
export type ScheduleMonthYearQuery = z.infer<
  typeof scheduleMonthYearQuerySchema
>

/** POST .../notify-whatsapp — ver specs/escalacoes-whatsapp-notificacao.md.
 *  Mesmo formato de mês/ano da geração; sem payload adicional, o backend
 *  decide quem recebe a partir da escala já gerada daquele período. */
export const notifyScheduleWhatsAppSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
})
export type NotifyScheduleWhatsAppDto = z.infer<
  typeof notifyScheduleWhatsAppSchema
>

export const notifyScheduleWhatsAppResultStatusSchema = z.enum([
  'sent',
  'skipped',
  'error',
])
export const notifyScheduleWhatsAppResultSchema = z.object({
  userId: z.string().uuid(),
  userName: z.string(),
  status: notifyScheduleWhatsAppResultStatusSchema,
  // Preenchido em 'skipped' (ex.: "sem telefone cadastrado") e 'error'
  // (mensagem original do Twilio) — nunca em 'sent'.
  reason: z.string().optional(),
})
export type NotifyScheduleWhatsAppResult = z.infer<
  typeof notifyScheduleWhatsAppResultSchema
>
