import type {
  CreateCarouselImageDto,
  CreatePostDto,
  PublishPostDto,
  ReorderCarouselDto,
  UpdateCarouselImageDto,
  UpdatePostDto,
} from '@imw/shared'
import { apiClient } from '../../lib/api-client'
import type { CarouselImageDto, PostDto } from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/posts-events/presentation/routes). */

export async function fetchAdminPosts(): Promise<PostDto[]> {
  const { data } = await apiClient.get<PostDto[]>('/admin/posts')
  return data
}

export async function createPostRequest(payload: CreatePostDto): Promise<PostDto> {
  const { data } = await apiClient.post<PostDto>('/posts', payload)
  return data
}

export async function updatePostRequest(id: string, payload: UpdatePostDto): Promise<PostDto> {
  const { data } = await apiClient.patch<PostDto>(`/posts/${id}`, payload)
  return data
}

export async function publishPostRequest(id: string, payload: PublishPostDto): Promise<PostDto> {
  const { data } = await apiClient.patch<PostDto>(`/posts/${id}/publish`, payload)
  return data
}

export async function deletePostRequest(id: string): Promise<void> {
  await apiClient.delete(`/posts/${id}`)
}

export async function fetchAdminCarouselImages(): Promise<CarouselImageDto[]> {
  const { data } = await apiClient.get<CarouselImageDto[]>('/admin/carousel-images')
  return data
}

export async function createCarouselImageRequest(
  payload: CreateCarouselImageDto,
): Promise<CarouselImageDto> {
  const { data } = await apiClient.post<CarouselImageDto>('/carousel-images', payload)
  return data
}

export async function updateCarouselImageRequest(
  id: string,
  payload: UpdateCarouselImageDto,
): Promise<CarouselImageDto> {
  const { data } = await apiClient.patch<CarouselImageDto>(`/carousel-images/${id}`, payload)
  return data
}

export async function reorderCarouselImagesRequest(payload: ReorderCarouselDto): Promise<void> {
  await apiClient.patch('/carousel-images/reorder', payload)
}

export async function deleteCarouselImageRequest(id: string): Promise<void> {
  await apiClient.delete(`/carousel-images/${id}`)
}
