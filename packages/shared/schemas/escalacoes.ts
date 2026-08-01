import { z } from 'zod'

import { brazilianPhoneE164Schema } from './user'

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

// Pareamento inicial opcional (ver spec, "Pareamento inicial — múltiplas
// duplas"): o editor pode fixar VÁRIAS duplas simultâneas (ex.: "José sempre
// com Larissa" e "Gabriel sempre com Camila"), cada uma com sua própria
// contagem de rodadas (`roundCount`), espalhadas uniformemente pelo mês —
// nunca um bloco consecutivo a partir da 1ª, e a MESMA dupla nunca aparece em
// duas rodadas consecutivas. Nas rodadas de folga entre uma aparição e outra
// de cada dupla, o rodízio automático decide normalmente (recência +
// anti-repetição + PRNG seedado), sem mais nenhum caso especial. Substitui o
// antigo pareamento único (`initialPairing`/`initialPairingRoundCount`).
export const scheduleFixedPairingSchema = z
  .object({
    projectionUserId: z.string().uuid(),
    storiesUserId: z.string().uuid(),
    roundCount: z.number().int().min(1).max(12).default(1),
  })
  .refine((pairing) => pairing.projectionUserId !== pairing.storiesUserId, {
    message: 'Projeção e Stories precisam ser pessoas diferentes',
  })
export type ScheduleFixedPairing = z.infer<typeof scheduleFixedPairingSchema>

// Exclusão de pareamento (ver spec, "Exclusões de pareamento no rodízio
// livre") — o OPOSTO semântico de `scheduleFixedPairingSchema`: em vez de
// forçar duas pessoas sempre juntas, impede que duas pessoas específicas
// apareçam juntas na mesma rodada pelo rodízio automático LIVRE (nunca afeta
// duplas fixas). Par não-ordenado/simétrico — A exclui B tanto quanto B
// exclui A. Múltiplas exclusões podem coexistir e compartilhar pessoas.
export const schedulePairingExclusionSchema = z
  .object({
    userIdA: z.string().uuid(),
    userIdB: z.string().uuid(),
  })
  .refine((exclusion) => exclusion.userIdA !== exclusion.userIdB, {
    message: 'Uma exclusão de pareamento precisa ter duas pessoas diferentes',
  })
export type SchedulePairingExclusion = z.infer<
  typeof schedulePairingExclusionSchema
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
  // Lista de duplas fixas — ver scheduleFixedPairingSchema acima. Vazio por
  // padrão (nenhum pareamento inicial, comportamento original).
  pairings: z.array(scheduleFixedPairingSchema).default([]),
  // Lista de exclusões de pareamento — ver schedulePairingExclusionSchema
  // acima. Vazio por padrão (nenhuma exclusão, comportamento original).
  // Ortogonal a `pairings`: não afeta duplas fixas, só a seleção livre.
  pairingExclusions: z.array(schedulePairingExclusionSchema).default([]),
  // true = calcula o mês inteiro em memória (preserva a matemática de
  // anti-repetição, que depende do histórico completo) mas persiste só as
  // linhas com `serviceDate >= hoje` (UTC, início do dia) — não afeta
  // `existsAnyForMonth`/`overwrite`, que continuam olhando pro mês inteiro
  // pra detectar conflito. Ver spec, "Gerar a partir de hoje".
  fromToday: z.boolean().optional(),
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

/** 4 modos de envio (ver specs/escalacoes-whatsapp-notificacao.md, "3 modos
 *  de envio" + "Envio pra grupo do WhatsApp"):
 *  - individual (default): cada pessoa escalada no mês recebe só o PDF da
 *    escala DELA — comportamento original, sem mudança nenhuma.
 *  - full-to-number: um único PDF consolidado (todo mundo, todas as datas)
 *    pra um número avulso informado em `phone` — pode não pertencer a
 *    nenhum usuário cadastrado no sistema.
 *  - full-to-all: o MESMO PDF consolidado (renderizado uma única vez)
 *    mandado pra cada pessoa que tem escala no mês (mesma população/regra de
 *    skip do modo individual).
 *  - full-to-group: o MESMO PDF/planilha consolidado mandado pra um GRUPO do
 *    WhatsApp (`groupId`) — EXCLUSIVO do canal alternativo (whatsapp-web.js);
 *    a API oficial (Twilio) não suporta enviar pra grupo de terceiros, então
 *    este modo nunca aparece no diálogo Twilio nem é aceito pela rota
 *    `.../notify-whatsapp` (só `.../notify-whatsapp-web`). */
export const notifyScheduleWhatsAppModeSchema = z.enum([
  'individual',
  'full-to-number',
  'full-to-all',
  'full-to-group',
])
export type NotifyScheduleWhatsAppMode = z.infer<
  typeof notifyScheduleWhatsAppModeSchema
>

/** POST .../notify-whatsapp — ver specs/escalacoes-whatsapp-notificacao.md.
 *  Mesmo formato de mês/ano da geração; o backend decide quem recebe a
 *  partir da escala já gerada daquele período (exceto no modo
 *  `full-to-number`, que manda pro `phone` informado, cadastrado ou não). */
// Formato do anexo — EXCLUSIVO do modo 'full-to-number' (ver
// NotifyFullScheduleWhatsAppUseCase.sendToNumber): 'pdf' (default, mesmo
// comportamento de sempre, gerado por SchedulePdfRendererPort.renderFull) ou
// 'xlsx' (reaproveita o MESMO gerador do botão "Baixar planilha" —
// infrastructure/export/schedule-workbook-writer.ts — nunca duplica a lógica
// de export). Ignorado pelos modos 'individual'/'full-to-all' (sempre PDF,
// não foi pedido formato alternativo pra eles).
export const notifyScheduleWhatsAppAttachmentFormatSchema = z.enum([
  'pdf',
  'xlsx',
])
export type NotifyScheduleWhatsAppAttachmentFormat = z.infer<
  typeof notifyScheduleWhatsAppAttachmentFormatSchema
>

/**
 * Mensagem escrita à mão no momento do envio, substituindo o template
 * pronto do backend (ver `buildWhatsAppMessage`/`buildLouvorWhatsAppMessage`
 * e specs/escalacoes-whatsapp-notificacao.md, "Template da mensagem").
 * Opcional em todo lugar: ausente = template de sempre, então nenhum
 * chamador antigo muda de comportamento.
 *
 * Vale pros dois submenus (Mídia e Louvor) e pros dois canais — a escolha é
 * de quem envia, não do canal. O anexo (PDF/planilha) **nunca** é afetado
 * por isso: o texto customizado troca só o corpo da mensagem.
 *
 * Sem saudação automática por hora/gênero quando customizada — quem escreve
 * o texto decide como cumprimentar; misturar as duas coisas geraria
 * mensagens com duas saudações coladas.
 *
 * O limite de 4096 caracteres é o do próprio WhatsApp para o corpo de uma
 * mensagem de texto — acima disso o envio falharia lá, não aqui.
 */
export const whatsAppCustomMessageSchema = z
  .string()
  .trim()
  .min(1, 'Escreva a mensagem ou volte para o template padrão')
  .max(4096, 'A mensagem pode ter no máximo 4096 caracteres')
export type WhatsAppCustomMessage = z.infer<typeof whatsAppCustomMessageSchema>

export const notifyScheduleWhatsAppSchema = z
  .object({
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2000).max(2100),
    mode: notifyScheduleWhatsAppModeSchema.default('individual'),
    // Obrigatório só quando mode === 'full-to-number' (ver .refine abaixo) —
    // mesmo formato E.164 BR de User.phone (reaproveitado de schemas/user.ts,
    // não duplicado), mas aqui é um número AVULSO: pode não pertencer a
    // nenhum usuário cadastrado.
    phone: brazilianPhoneE164Schema.optional(),
    // Obrigatório só quando mode === 'full-to-group' (ver .refine abaixo) —
    // JID do grupo (ex.: '1203630...@g.us'), obtido via `GET
    // /whatsapp-web/groups`. EXCLUSIVO do canal alternativo — nunca validado
    // como E.164, é um identificador interno do whatsapp-web.js, não um
    // telefone.
    groupId: z.string().min(1).optional(),
    attachmentFormat: notifyScheduleWhatsAppAttachmentFormatSchema
      .optional()
      .default('pdf'),
    // Ver whatsAppCustomMessageSchema acima — ausente = template pronto.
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
