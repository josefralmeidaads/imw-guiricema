import { z } from 'zod'

import {
  notifyScheduleWhatsAppAttachmentFormatSchema,
  notifyScheduleWhatsAppModeSchema,
  notifyScheduleWhatsAppResultSchema,
  whatsAppCustomMessageSchema,
} from './escalacoes'
import { brazilianPhoneE164Schema } from './user'

/**
 * Escalacoes -> Louvor -- ver specs/escalacoes-louvor-rodizio.md. Arquivo
 * NOVO, irmao de escalacoes.ts (Midia) -- nunca o modifica nem reaproveita
 * seus schemas de payload (a forma dos dados e diferente: datas
 * independentes, sem `roundFridayDate`/pareamento/`fromToday`).
 */

export const louvorBaseFunctionSchema = z.enum([
  'vocal',
  'back_vocal',
  'instrumental',
])
export type LouvorBaseFunction = z.infer<typeof louvorBaseFunctionSchema>

export const louvorInstrumentSchema = z.enum([
  'bateria',
  'guitarra',
  'contra_baixo',
  'teclado',
  'violao',
  'violao_aux',
])
export type LouvorInstrument = z.infer<typeof louvorInstrumentSchema>

const INSTRUMENTAL_FUNCTION_PATTERN =
  /^instrumental:(bateria|guitarra|contra_baixo|teclado|violao|violao_aux)$/

/** `'vocal' | 'back_vocal' | 'ministrante' | 'instrumental:<instrumento>'` --
 *  o composto instrumental nao mapeia bem pra um z.enum simples, entao e'
 *  validado por regex; o tipo TS exportado (nao derivado do zod) e' a uniao
 *  literal completa, usada por todo o resto do modulo. */
export const louvorScheduleFunctionSchema = z
  .string()
  .refine(
    (value) =>
      value === 'vocal' ||
      value === 'back_vocal' ||
      value === 'ministrante' ||
      INSTRUMENTAL_FUNCTION_PATTERN.test(value),
    { message: 'Funcao de Louvor invalida' },
  )
export type LouvorScheduleFunction =
  'vocal' | 'back_vocal' | 'ministrante' | `instrumental:${LouvorInstrument}`

export const louvorScheduleAssignmentSourceSchema = z.enum([
  'generated',
  'manual',
  'imported',
])
export type LouvorScheduleAssignmentSource = z.infer<
  typeof louvorScheduleAssignmentSourceSchema
>

export const createLouvorScheduleAssignmentSchema = z.object({
  serviceDate: z.coerce.date(),
  function: louvorScheduleFunctionSchema,
  userId: z.string().uuid('Selecione uma pessoa'),
})
export type CreateLouvorScheduleAssignmentDto = z.infer<
  typeof createLouvorScheduleAssignmentSchema
>

export const updateLouvorScheduleAssignmentSchema =
  createLouvorScheduleAssignmentSchema.partial()
export type UpdateLouvorScheduleAssignmentDto = z.infer<
  typeof updateLouvorScheduleAssignmentSchema
>

/** Capacidade por pessoa (ver spec, "Capacidade por pessoa") --
 *  `functions` acumula funcoes-base (uma pessoa pode ser vocal E
 *  instrumental); `instruments` so' importa quando 'instrumental' esta em
 *  `functions` (multi-selecao); `isMinistrante` e' uma marcacao combinavel,
 *  NUNCA um role; `ministranteFirstSundayOfMonth` so' tem efeito se
 *  `isMinistrante`. */
export const louvorPersonCapabilitySchema = z.object({
  userId: z.string().uuid(),
  functions: z.array(louvorBaseFunctionSchema).default([]),
  instruments: z.array(louvorInstrumentSchema).default([]),
  isMinistrante: z.boolean().default(false),
  ministranteFirstSundayOfMonth: z.boolean().default(false),
})
export type LouvorPersonCapabilityAssignment = z.infer<
  typeof louvorPersonCapabilitySchema
>

/** Exclusao de geracao automatica por pessoa+DATA ESPECIFICA (novo, nao
 *  existe em Midia) -- ver spec, regra 4. */
export const louvorDateExclusionSchema = z.object({
  userId: z.string().uuid(),
  date: z.coerce.date(),
})
export type LouvorDateExclusionDto = z.infer<typeof louvorDateExclusionSchema>

export const generateMonthlyLouvorScheduleSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  capabilities: z.array(louvorPersonCapabilitySchema).default([]),
  extraSaturdayDates: z.array(z.coerce.date()).default([]),
  overwrite: z.boolean().default(false),
  dateExclusions: z.array(louvorDateExclusionSchema).default([]),
  // userId pinado pro ministrante do 1o culto de domingo do mes -- ver
  // spec, "Ministrante -- primeiro culto de domingo do mes". No maximo uma
  // pessoa (e' um campo unico, nao uma lista).
  ministrantePinFirstSunday: z.string().uuid().optional(),
})
export type GenerateMonthlyLouvorScheduleDto = z.infer<
  typeof generateMonthlyLouvorScheduleSchema
>

/** Devolvido junto com as linhas geradas quando alguma posicao+data ficou
 *  sem ninguem por causa de uma exclusao -- nunca aborta a geracao (ver
 *  spec, regra 4). */
export const louvorGenerationWarningSchema = z.object({
  date: z.coerce.date(),
  function: z.string(),
  message: z.string(),
})
export type LouvorGenerationWarningDto = z.infer<
  typeof louvorGenerationWarningSchema
>

export const eligibleLouvorUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  functions: z.array(louvorBaseFunctionSchema),
  instruments: z.array(louvorInstrumentSchema),
  isMinistrante: z.boolean(),
  ministranteFirstSundayOfMonth: z.boolean(),
})
export type EligibleLouvorUserDto = z.infer<typeof eligibleLouvorUserSchema>

export const louvorScheduleMonthYearQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
})
export type LouvorScheduleMonthYearQuery = z.infer<
  typeof louvorScheduleMonthYearQuerySchema
>

/** POST .../notify-whatsapp e .../notify-whatsapp-web (Louvor).
 *
 *  Atualizacao 2026-08-01: o escopo reduzido de antes (so' o modo
 *  individual) acabou -- Louvor agora aceita EXATAMENTE os mesmos 4 modos
 *  de Midia (`notifyScheduleWhatsAppModeSchema`), incluindo PDF individual
 *  por pessoa, PDF/planilha completa pra um numero, pra todo mundo e pra um
 *  GRUPO do WhatsApp (este ultimo, como em Midia, EXCLUSIVO do canal
 *  alternativo). Os campos sao reaproveitados de `schemas/escalacoes.ts`,
 *  nunca redeclarados aqui -- se a regra mudar la', muda nos dois submenus
 *  de uma vez. */
export const notifyLouvorScheduleWhatsAppSchema = z
  .object({
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2000).max(2100),
    /**
     * Escopo do envio DENTRO do mes (2026-08-01). Ausente = mes inteiro,
     * comportamento de sempre. Preenchido = so' o culto daquela data --
     * cobre o caso real de "a escala do domingo mudou, quero avisar so'
     * quem toca nesse dia" sem despejar o mes inteiro no grupo.
     *
     * Ortogonal ao `mode`: os 4 modos (individual / completa p/ um numero /
     * completa p/ todos / grupo) funcionam igual nos dois escopos. No escopo
     * de um culto, "todos"/"individual" significam as pessoas escaladas
     * NAQUELE dia, e o PDF/planilha "completo" traz so' aquele culto.
     *
     * `month`/`year` continuam obrigatorios mesmo com `serviceDate` --
     * o backend busca por mes e filtra em memoria (um mes tem ~10 cultos),
     * entao os tres campos precisam ser coerentes entre si; o `.refine`
     * abaixo garante isso em vez de confiar no front.
     */
    serviceDate: z.coerce.date().optional(),
    mode: notifyScheduleWhatsAppModeSchema.default('individual'),
    phone: brazilianPhoneE164Schema.optional(),
    groupId: z.string().min(1).optional(),
    attachmentFormat: notifyScheduleWhatsAppAttachmentFormatSchema
      .optional()
      .default('pdf'),
    customMessage: whatsAppCustomMessageSchema.optional(),
  })
  .refine((data) => data.mode !== 'full-to-number' || Boolean(data.phone), {
    message: 'Informe o telefone para enviar a escala completa a um número',
    path: ['phone'],
  })
  .refine((data) => data.mode !== 'full-to-group' || Boolean(data.groupId), {
    message: 'Informe o grupo para enviar a escala completa a um grupo',
    path: ['groupId'],
  })
  // `serviceDate` fora do mes/ano informados nunca acharia escala nenhuma e
  // o envio sairia vazio sem explicacao — barrar aqui deixa o erro obvio.
  .refine(
    (data) =>
      !data.serviceDate ||
      (data.serviceDate.getUTCMonth() + 1 === data.month &&
        data.serviceDate.getUTCFullYear() === data.year),
    {
      message: 'O culto selecionado não pertence ao mês/ano informado',
      path: ['serviceDate'],
    },
  )
export type NotifyLouvorScheduleWhatsAppDto = z.infer<
  typeof notifyLouvorScheduleWhatsAppSchema
>

export const notifyLouvorScheduleWhatsAppResultSchema =
  notifyScheduleWhatsAppResultSchema
export type NotifyLouvorScheduleWhatsAppResult = z.infer<
  typeof notifyLouvorScheduleWhatsAppResultSchema
>
