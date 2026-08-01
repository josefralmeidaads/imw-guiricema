import { z } from 'zod'

export const bibleVersionSchema = z.enum([
  'nvi',
  'ra',
  'acf',
  'kjv',
  'bbe',
  'rvr',
  'apee',
  // Única versão buscada ao vivo via BIBLIAAPI (bibliaapi.com.br) — as
  // outras 7 vêm de abibliadigital.com.br. Ver
  // BibleVerseProviderRouter/specs/devocional-versiculo-do-dia.md.
  'ntlh',
])
export type BibleVersion = z.infer<typeof bibleVersionSchema>

/** Sem `isFallback` desde 2026-08-01: o versículo estático de reserva foi
 *  removido, então o campo não teria mais nenhum valor possível além de
 *  `false`. Indisponibilidade da API externa agora é `404`, mesma convenção
 *  de `GET /devotionals/random` — ver BibleVerseController.getDaily. */
export const dailyVerseResponseSchema = z.object({
  reference: z.string(),
  text: z.string(),
  version: z.string(),
})
export type DailyVerseResponseDto = z.infer<typeof dailyVerseResponseSchema>

export const bibleVersionSettingResponseSchema = z.object({
  bibleVersion: bibleVersionSchema,
})
export type BibleVersionSettingResponseDto = z.infer<
  typeof bibleVersionSettingResponseSchema
>

export const updateBibleVersionSettingSchema = z.object({
  bibleVersion: bibleVersionSchema,
})
export type UpdateBibleVersionSettingDto = z.infer<
  typeof updateBibleVersionSettingSchema
>
