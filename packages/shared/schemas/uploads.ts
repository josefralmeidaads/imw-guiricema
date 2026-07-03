import { z } from 'zod'

// Contrato de resposta de `POST /uploads/images` (apps/api/src/modules/uploads) —
// ver specs/upload-imagens-posts.md, seção "Contrato". Único schema de
// resposta desse endpoint: front (dropzone de post/carousel) e back
// compartilham o mesmo formato, sem duplicar validação.
export const imageUploadResponseSchema = z.object({
  url: z.string().url(),
})
export type ImageUploadResponseDto = z.infer<typeof imageUploadResponseSchema>
