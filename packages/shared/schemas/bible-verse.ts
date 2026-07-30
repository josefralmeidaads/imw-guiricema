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

export const dailyVerseResponseSchema = z.object({
  reference: z.string(),
  text: z.string(),
  version: z.string(),
  isFallback: z.boolean(),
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
