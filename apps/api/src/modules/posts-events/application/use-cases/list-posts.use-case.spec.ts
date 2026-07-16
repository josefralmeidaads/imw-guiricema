import { describe, expect, it } from 'vitest'

import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { CreatePostInput } from '../../domain/repositories/posts-events.repository'
import { DeletePostUseCase } from './delete-post.use-case'
import { ListPostsUseCase } from './list-posts.use-case'
import { PublishPostUseCase } from './publish-post.use-case'

/**
 * Ver specs/posts-eventos-crud.md, critérios de aceite 1 e 2:
 * 1. Post criado como rascunho não aparece em apps/site até ser publicado.
 * 2. Excluir um post publicado o remove do site público mas o registro
 *    permanece no banco com deletedAt preenchido.
 *
 * `ListPostsUseCase` é o único use case de listagem (ver comentário na
 * própria classe) — a rota pública (GET /posts) sempre chama com
 * `status: 'published'` fixo, a rota admin (GET /admin/posts) repassa o
 * filtro completo. Aqui testamos o contrato via fakes em memória, sem
 * Postgres real (mesmo padrão dos testes de financeiro).
 */
const newsInput: CreatePostInput = {
  type: 'news',
  title: 'Culto especial de aniversário da igreja',
  subtitle: null,
  description: 'Venha celebrar conosco no próximo domingo.',
  coverImageUrl: null,
  eventDate: null,
  eventLocation: null,
  eventCategory: null,
  authorId: 'user-content-admin',
}

describe('ListPostsUseCase — visibilidade pública vs. admin', () => {
  it('post recém-criado nasce draft e NÃO aparece na listagem pública (status: published), mas aparece na listagem admin (sem filtro de status)', async () => {
    const repository = new FakePostRepository()
    const listPosts = new ListPostsUseCase(repository)

    const created = await repository.create(newsInput)
    expect(created.status).toBe('draft')

    const publicList = await listPosts.execute({ status: 'published' })
    expect(publicList.find((post) => post.id === created.id)).toBeUndefined()

    const adminList = await listPosts.execute({})
    expect(adminList.find((post) => post.id === created.id)).toBeDefined()
  })

  it('post só passa a aparecer na listagem pública depois de publicado explicitamente (nunca automático ao salvar)', async () => {
    const repository = new FakePostRepository()
    const listPosts = new ListPostsUseCase(repository)
    const publishPost = new PublishPostUseCase(repository)

    const created = await repository.create(newsInput)

    let publicList = await listPosts.execute({ status: 'published' })
    expect(publicList).toHaveLength(0)

    await publishPost.execute({ id: created.id, status: 'published' })

    publicList = await listPosts.execute({ status: 'published' })
    expect(publicList.map((post) => post.id)).toContain(created.id)
  })

  it('post publicado e depois soft-deletado some da listagem pública E da listagem admin, mas o registro permanece no banco com deletedAt preenchido (recuperável via findById)', async () => {
    const repository = new FakePostRepository()
    const listPosts = new ListPostsUseCase(repository)
    const publishPost = new PublishPostUseCase(repository)
    const deletePost = new DeletePostUseCase(repository)

    const created = await repository.create(newsInput)
    await publishPost.execute({ id: created.id, status: 'published' })

    let publicList = await listPosts.execute({ status: 'published' })
    expect(publicList.map((post) => post.id)).toContain(created.id)

    await deletePost.execute({ id: created.id })

    publicList = await listPosts.execute({ status: 'published' })
    expect(publicList.find((post) => post.id === created.id)).toBeUndefined()

    const adminList = await listPosts.execute({})
    expect(adminList.find((post) => post.id === created.id)).toBeUndefined()

    // O soft delete nunca é um DELETE físico — o registro segue no banco,
    // recuperável via findById, com deletedAt preenchido e os dados intactos.
    const recovered = await repository.findById(created.id)
    expect(recovered).not.toBeNull()
    expect(recovered?.deletedAt).not.toBeNull()
    expect(recovered?.status).toBe('published')
    expect(recovered?.title).toBe(newsInput.title)
  })

  it('GET /posts/:id público (GetPublishedPostUseCase) nunca vaza um post draft nem um post soft-deletado — 404 nos dois casos', async () => {
    const repository = new FakePostRepository()
    const publishPost = new PublishPostUseCase(repository)
    const deletePost = new DeletePostUseCase(repository)

    const draft = await repository.create(newsInput)
    expect(await repository.findPublishedById(draft.id)).toBeNull()

    const published = await repository.create(newsInput)
    await publishPost.execute({ id: published.id, status: 'published' })
    expect(await repository.findPublishedById(published.id)).not.toBeNull()

    await deletePost.execute({ id: published.id })
    expect(await repository.findPublishedById(published.id)).toBeNull()
  })

  it('lança erro ao tentar excluir um post inexistente', async () => {
    const repository = new FakePostRepository()
    const deletePost = new DeletePostUseCase(repository)

    await expect(deletePost.execute({ id: 'id-inexistente' })).rejects.toThrow()
  })

  it('filtro eventDate: "today" (card "Agenda hoje") só traz eventos com eventDate igual ao dia de calendário local atual', async () => {
    const repository = new FakePostRepository()
    const listPosts = new ListPostsUseCase(repository)

    const now = new Date()
    const todayUtcMidnight = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    )
    const tomorrowUtcMidnight = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1),
    )

    const eventToday = await repository.create({
      type: 'event',
      title: 'Culto de hoje',
      subtitle: null,
      description: 'Evento de hoje.',
      coverImageUrl: null,
      eventDate: todayUtcMidnight,
      eventLocation: 'Templo',
      eventCategory: 'culto',
      authorId: 'user-content-admin',
    })
    const eventTomorrow = await repository.create({
      type: 'event',
      title: 'Culto de amanhã',
      subtitle: null,
      description: 'Evento de amanhã.',
      coverImageUrl: null,
      eventDate: tomorrowUtcMidnight,
      eventLocation: 'Templo',
      eventCategory: 'culto',
      authorId: 'user-content-admin',
    })

    const results = await listPosts.execute({
      type: 'event',
      eventDate: 'today',
    })

    expect(results.map((post) => post.id)).toContain(eventToday.id)
    expect(results.map((post) => post.id)).not.toContain(eventTomorrow.id)
  })
})
