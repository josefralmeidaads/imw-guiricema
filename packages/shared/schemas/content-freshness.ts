import { z } from 'zod'

export const contentFreshnessResponseSchema = z.object({
  latestUpdatedAt: z.string().nullable(),
})
export type ContentFreshnessResponseDto = z.infer<
  typeof contentFreshnessResponseSchema
>
