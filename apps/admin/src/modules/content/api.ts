import type {
  ContactMessage,
  CreateCarouselImageDto,
  CreateDevotionalDto,
  CreateFeaturedSlideDto,
  CreateMinistryDto,
  CreatePostDto,
  ImageUploadResponseDto,
  MarkContactMessageReadDto,
  ModerateCommentDto,
  PostCommentStatus,
  PublishPostDto,
  ReorderCarouselDto,
  UpdateCarouselImageDto,
  UpdateDevotionalDto,
  UpdateFeaturedSlideDto,
  UpdateMinistryDto,
  UpdatePostDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type {
  AdminCommentDto,
  CarouselImageDto,
  DevotionalDto,
  FeaturedSlideDto,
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
