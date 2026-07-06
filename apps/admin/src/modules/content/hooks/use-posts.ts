import type { CreatePostDto, PublishPostDto, UpdatePostDto } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createPostRequest,
  deletePostRequest,
  fetchAdminPosts,
  publishPostRequest,
  updatePostRequest,
} from '../api'
import type { PostDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UsePostsResult {
  posts: PostDto[]
  status: FetchStatus
  reload: () => void
  createPost: (payload: CreatePostDto) => Promise<PostDto>
  updatePost: (id: string, payload: UpdatePostDto) => Promise<PostDto>
  publishPost: (id: string, payload: PublishPostDto) => Promise<PostDto>
  deletePost: (post: PostDto) => Promise<void>
}

/** Busca única em `/admin/posts` — as abas da tabela filtram client-side sobre este mesmo array. */
export function usePosts(): UsePostsResult {
  const [posts, setPosts] = useState<PostDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminPosts()
      .then((data) => {
        setPosts(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createPost = useCallback(
    async (payload: CreatePostDto): Promise<PostDto> => {
      try {
        const created = await createPostRequest(payload)
        setPosts((prev) => [created, ...prev])
        toast({
          title: 'Post criado',
          description: `"${created.title}" foi salvo como rascunho.`,
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar post',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-post-failed')
      }
    },
    [],
  )

  const updatePost = useCallback(
    async (id: string, payload: UpdatePostDto): Promise<PostDto> => {
      try {
        const updated = await updatePostRequest(id, payload)
        setPosts((prev) =>
          prev.map((post) => (post.id === id ? updated : post)),
        )
        toast({
          title: 'Post atualizado',
          description: `"${updated.title}" foi salvo.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar post',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-post-failed')
      }
    },
    [],
  )

  const publishPost = useCallback(
    async (id: string, payload: PublishPostDto): Promise<PostDto> => {
      try {
        const updated = await publishPostRequest(id, payload)
        setPosts((prev) =>
          prev.map((post) => (post.id === id ? updated : post)),
        )
        toast({
          title:
            payload.status === 'published'
              ? 'Post publicado'
              : 'Post despublicado',
          description: `"${updated.title}" agora está ${
            payload.status === 'published' ? 'visível no site' : 'como rascunho'
          }.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao alterar status',
          description:
            'Não foi possível alterar o status do post. Tente novamente.',
        })
        throw new Error('publish-post-failed')
      }
    },
    [],
  )

  const deletePost = useCallback(async (post: PostDto): Promise<void> => {
    try {
      await deletePostRequest(post.id)
      setPosts((prev) => prev.filter((item) => item.id !== post.id))
      toast({
        title: 'Post excluído',
        description: `"${post.title}" foi removido da listagem.`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir post',
        description: 'Não foi possível excluir. Tente novamente.',
      })
      throw new Error('delete-post-failed')
    }
  }, [])

  return {
    posts,
    status,
    reload,
    createPost,
    updatePost,
    publishPost,
    deletePost,
  }
}
