import type {
  BibleVersionSettingResponseDto,
  ContactMessage,
  CreateCarouselImageDto,
  CreateDevotionalDto,
  CreateFeaturedSlideDto,
  CreateGceuLetterDto,
  CreateMinistryDto,
  CreatePostDto,
  GceuDocumentUploadResponseDto,
  GceuRecipientDto,
  ImageUploadResponseDto,
  MarkContactMessageReadDto,
  ModerateCommentDto,
  PostCommentStatus,
  PublishPostDto,
  ReorderCarouselDto,
  SendGceuLetterWhatsAppDto,
  SendGceuLetterWhatsAppResult,
  UpdateBibleVersionSettingDto,
  UpdateCarouselImageDto,
  UpdateDevotionalDto,
  UpdateFeaturedSlideDto,
  UpdateGceuLetterDto,
  UpdateMinistryDto,
  UpdatePostDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type {
  AdminCommentDto,
  CarouselImageDto,
  DevotionalDto,
  FeaturedSlideDto,
  GceuLetterDto,
  MinistryDto,
  PostDto,
} from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/posts-events/presentation/routes). */

export async function fetchAdminPosts(): Promise<PostDto[]> {
  const { data } = await apiClient.get<PostDto[]>('/admin/posts')
  return data
}

export async function createPostRequest(
  payload: CreatePostDto,
): Promise<PostDto> {
  const { data } = await apiClient.post<PostDto>('/posts', payload)
  return data
}

export async function updatePostRequest(
  id: string,
  payload: UpdatePostDto,
): Promise<PostDto> {
  const { data } = await apiClient.patch<PostDto>(`/posts/${id}`, payload)
  return data
}

export async function publishPostRequest(
  id: string,
  payload: PublishPostDto,
): Promise<PostDto> {
  const { data } = await apiClient.patch<PostDto>(
    `/posts/${id}/publish`,
    payload,
  )
  return data
}

export async function deletePostRequest(id: string): Promise<void> {
  await apiClient.delete(`/posts/${id}`)
}

/**
 * Upload de arquivo (dropzone de "Imagem de capa"/"Imagem") — ver
 * apps/api/src/modules/uploads e specs/upload-imagens-posts.md. Só monta o
 * `FormData` e devolve a URL pública; validação de tipo/tamanho já rodou no
 * `Dropzone` (@imw/ui-kit) antes de chegar aqui.
 */
export async function uploadImageRequest(
  file: File,
): Promise<ImageUploadResponseDto> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<ImageUploadResponseDto>(
    '/uploads/images',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return data
}

export async function fetchAdminCarouselImages(): Promise<CarouselImageDto[]> {
  const { data } = await apiClient.get<CarouselImageDto[]>(
    '/admin/carousel-images',
  )
  return data
}

export async function createCarouselImageRequest(
  payload: CreateCarouselImageDto,
): Promise<CarouselImageDto> {
  const { data } = await apiClient.post<CarouselImageDto>(
    '/carousel-images',
    payload,
  )
  return data
}

export async function updateCarouselImageRequest(
  id: string,
  payload: UpdateCarouselImageDto,
): Promise<CarouselImageDto> {
  const { data } = await apiClient.patch<CarouselImageDto>(
    `/carousel-images/${id}`,
    payload,
  )
  return data
}

export async function reorderCarouselImagesRequest(
  payload: ReorderCarouselDto,
): Promise<void> {
  await apiClient.patch('/carousel-images/reorder', payload)
}

export async function deleteCarouselImageRequest(id: string): Promise<void> {
  await apiClient.delete(`/carousel-images/${id}`)
}

export async function fetchAdminMinistries(): Promise<MinistryDto[]> {
  const { data } = await apiClient.get<MinistryDto[]>('/admin/ministries')
  return data
}

export async function createMinistryRequest(
  payload: CreateMinistryDto,
): Promise<MinistryDto> {
  const { data } = await apiClient.post<MinistryDto>('/ministries', payload)
  return data
}

export async function updateMinistryRequest(
  id: string,
  payload: UpdateMinistryDto,
): Promise<MinistryDto> {
  const { data } = await apiClient.patch<MinistryDto>(
    `/ministries/${id}`,
    payload,
  )
  return data
}

export async function deleteMinistryRequest(id: string): Promise<void> {
  await apiClient.delete(`/ministries/${id}`)
}

export async function fetchAdminFeaturedSlides(): Promise<FeaturedSlideDto[]> {
  const { data } = await apiClient.get<FeaturedSlideDto[]>(
    '/admin/featured-slides',
  )
  return data
}

export async function createFeaturedSlideRequest(
  payload: CreateFeaturedSlideDto,
): Promise<FeaturedSlideDto> {
  const { data } = await apiClient.post<FeaturedSlideDto>(
    '/featured-slides',
    payload,
  )
  return data
}

export async function updateFeaturedSlideRequest(
  id: string,
  payload: UpdateFeaturedSlideDto,
): Promise<FeaturedSlideDto> {
  const { data } = await apiClient.patch<FeaturedSlideDto>(
    `/featured-slides/${id}`,
    payload,
  )
  return data
}

export async function deleteFeaturedSlideRequest(id: string): Promise<void> {
  await apiClient.delete(`/featured-slides/${id}`)
}

export async function fetchAdminDevotionals(): Promise<DevotionalDto[]> {
  const { data } = await apiClient.get<DevotionalDto[]>('/admin/devotionals')
  return data
}

export async function createDevotionalRequest(
  payload: CreateDevotionalDto,
): Promise<DevotionalDto> {
  const { data } = await apiClient.post<DevotionalDto>('/devotionals', payload)
  return data
}

export async function updateDevotionalRequest(
  id: string,
  payload: UpdateDevotionalDto,
): Promise<DevotionalDto> {
  const { data } = await apiClient.patch<DevotionalDto>(
    `/devotionals/${id}`,
    payload,
  )
  return data
}

export async function deleteDevotionalRequest(id: string): Promise<void> {
  await apiClient.delete(`/devotionals/${id}`)
}

/** Config "Versão da Bíblia" do card Devocional do dia (ver
 * specs/devocional-versiculo-do-dia.md). Linha única de configuração global,
 * sem lista/create/delete — só GET/PATCH. */
export async function fetchBibleVersionSetting(): Promise<BibleVersionSettingResponseDto> {
  const { data } = await apiClient.get<BibleVersionSettingResponseDto>(
    '/admin/settings/bible-version',
  )
  return data
}

export async function updateBibleVersionSetting(
  payload: UpdateBibleVersionSettingDto,
): Promise<void> {
  await apiClient.patch('/admin/settings/bible-version', payload)
}

/** Cartas Gceu (ver apps/api/src/modules/gceu/presentation/routes e
 * specs/site-v2-content-expansion.md, Fase 5b). `GET /admin/gceu/letters`
 * traz ativas e inativas (diferente da rota pública `GET /gceu/letters`,
 * que só traz ativas — nunca usada aqui). */
export async function fetchAdminGceuLetters(): Promise<GceuLetterDto[]> {
  const { data } = await apiClient.get<GceuLetterDto[]>('/admin/gceu/letters')
  return data
}

export async function createGceuLetterRequest(
  payload: CreateGceuLetterDto,
): Promise<GceuLetterDto> {
  const { data } = await apiClient.post<GceuLetterDto>('/gceu/letters', payload)
  return data
}

export async function updateGceuLetterRequest(
  id: string,
  payload: UpdateGceuLetterDto,
): Promise<GceuLetterDto> {
  const { data } = await apiClient.patch<GceuLetterDto>(
    `/gceu/letters/${id}`,
    payload,
  )
  return data
}

export async function deleteGceuLetterRequest(id: string): Promise<void> {
  await apiClient.delete(`/gceu/letters/${id}`)
}

/** Upload do documento (Word ou PDF) da carta — mesmo padrão de
 * `uploadImageRequest` acima, só monta o `FormData` e devolve a URL
 * pública; validação de tipo/tamanho roda antes, no
 * `GceuDocumentUploadField` (não reaproveita o `Dropzone` do ui-kit, que é
 * hardcoded pra imagem). */
export async function uploadGceuDocumentRequest(
  file: File,
): Promise<GceuDocumentUploadResponseDto> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<GceuDocumentUploadResponseDto>(
    '/gceu/upload',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return data
}

/** Destinatários cadastrados com telefone — popula o `Select` do modo
 * "Individual" do envio por WhatsApp. */
export async function fetchAdminGceuRecipients(): Promise<GceuRecipientDto[]> {
  const { data } = await apiClient.get<GceuRecipientDto[]>(
    '/admin/gceu/recipients',
  )
  return data
}

/** Envio síncrono pelo canal alternativo (whatsapp-web.js) — diferente da
 * notificação de escala (Escalações), a resposta já traz o resultado
 * final, sem stage de progresso via WebSocket. */
export async function sendGceuLetterWhatsAppRequest(
  letterId: string,
  payload: SendGceuLetterWhatsAppDto,
): Promise<SendGceuLetterWhatsAppResult> {
  const { data } = await apiClient.post<SendGceuLetterWhatsAppResult>(
    `/gceu/letters/${letterId}/notify-whatsapp-web`,
    payload,
  )
  return data
}

/**
 * Fila de moderação (ver apps/api/src/modules/engagement/presentation/
 * routes/engagement.routes.ts) — mesmo backend do módulo `engagement`, mas
 * sem vazar esse boundary pro front (ver specs/comment-moderation-admin.md,
 * "Onde vive"): para quem modera, é só mais uma call do módulo de conteúdo.
 * Ordenado por `createdAt` ASC (mais antigo primeiro) já pelo backend.
 */
export async function fetchAdminComments(
  status: PostCommentStatus,
): Promise<AdminCommentDto[]> {
  const { data } = await apiClient.get<AdminCommentDto[]>('/admin/comments', {
    params: { status },
  })
  return data
}

export async function moderateCommentRequest(
  id: string,
  payload: ModerateCommentDto,
): Promise<AdminCommentDto> {
  const { data } = await apiClient.patch<AdminCommentDto>(
    `/admin/comments/${id}`,
    payload,
  )
  return data
}

/**
 * Inbox de mensagens do formulário de contato do site ("Planeje sua visita"
 * — ver apps/api/src/modules/contact e specs/site-contact-form.md). Usa o
 * tipo de leitura `ContactMessage` direto de `@imw/shared` (já é o shape
 * exato devolvido pelo backend, ver contactMessageSchema) em vez de um DTO
 * próprio deste módulo — diferente de `AdminCommentDto` acima, que existe
 * porque `engagement.ts` não exporta um schema de leitura equivalente. Sem
 * paginação/filtro nesta primeira versão (volume esperado é baixo).
 */
export async function fetchContactMessages(): Promise<ContactMessage[]> {
  const { data } = await apiClient.get<ContactMessage[]>(
    '/admin/contact-messages',
  )
  return data
}

export async function markContactMessageReadRequest(
  id: string,
  payload: MarkContactMessageReadDto,
): Promise<ContactMessage> {
  const { data } = await apiClient.patch<ContactMessage>(
    `/admin/contact-messages/${id}`,
    payload,
  )
  return data
}
