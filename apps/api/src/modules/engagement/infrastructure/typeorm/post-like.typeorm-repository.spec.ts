import { randomUUID } from 'node:crypto'

import type { DataSource } from 'typeorm'
import { describe, expect, it } from 'vitest'

import { PostLikeTypeOrmRepository } from './post-like.typeorm-repository'

interface FakeRow {
  id: string
  postId: string
  visitorId: string
}

function postgresUniqueViolation(): Error {
  return Object.assign(
    new Error(
      'duplicate key value violates unique constraint "post_like_post_visitor_uq"',
    ),
    { driverError: { code: '23505' } },
  )
}

/**
 * DataSource fake que simula uma tabela real (com a constraint única
 * (post_id, visitor_id) enforçada de verdade, igual o Postgres faria) —
 * usado só pra exercitar PostLikeTypeOrmRepository.toggle() sem precisar
 * de Postgres de verdade, mas ainda assim provando que duas execuções
 * "concorrentes" (chamadas via Promise.all, que naturalmente interleavam
 * nos pontos de `await` — mesmo padrão de
 * monthly-report.typeorm-repository.spec.ts, que mocka DataSource ao
 * invés de rodar contra um banco real) nunca deixam a linha duplicada
 * nem o erro de driver vazar cru pro use case.
 *
 * `insertError`, quando fornecido, substitui a checagem de constraint
 * única do fake e SEMPRE lança esse erro no INSERT — usado só pelo teste
 * de "erro de banco não relacionado à corrida" abaixo.
 */
function buildFakeDataSource(
  store: FakeRow[],
  insertError?: Error,
): DataSource {
  let idCounter = 0

  const manager = {
    createQueryBuilder: () => ({
      delete: () => ({
        from: () => ({
          where: (
            _sql: string,
            params: { postId: string; visitorId: string },
          ) => ({
            returning: () => ({
              execute: async () => {
                const idx = store.findIndex(
                  (row) =>
                    row.postId === params.postId &&
                    row.visitorId === params.visitorId,
                )
                if (idx === -1) return { raw: [] }
                const [removed] = store.splice(idx, 1)
                return { raw: [{ id: removed?.id }] }
              },
            }),
          }),
        }),
      }),
    }),
    insert: async (
      _entity: unknown,
      values: { postId: string; visitorId: string },
    ) => {
      if (insertError) throw insertError

      const exists = store.some(
        (row) =>
          row.postId === values.postId && row.visitorId === values.visitorId,
      )
      if (exists) throw postgresUniqueViolation()

      idCounter += 1
      store.push({
        id: String(idCounter),
        postId: values.postId,
        visitorId: values.visitorId,
      })
    },
  }

  return {
    transaction: async (cb: (m: typeof manager) => Promise<unknown>) =>
      cb(manager),
  } as unknown as DataSource
}

describe('PostLikeTypeOrmRepository.toggle', () => {
  it('descurte quando já existe linha pro (postId, visitorId) — DELETE encontra e remove', async () => {
    const postId = randomUUID()
    const visitorId = randomUUID()
    const store: FakeRow[] = [{ id: '1', postId, visitorId }]
    const repository = new PostLikeTypeOrmRepository(buildFakeDataSource(store))

    const result = await repository.toggle(postId, visitorId)

    expect(result).toEqual({ liked: false })
    expect(store).toHaveLength(0)
  })

  it('curte quando não existe linha — DELETE não acha nada, INSERT de fato', async () => {
    const postId = randomUUID()
    const visitorId = randomUUID()
    const store: FakeRow[] = []
    const repository = new PostLikeTypeOrmRepository(buildFakeDataSource(store))

    const result = await repository.toggle(postId, visitorId)

    expect(result).toEqual({ liked: true })
    expect(store).toHaveLength(1)
  })

  /**
   * Prova o critério de aceite "Duas chamadas concorrentes de POST
   * /posts/:id/like do mesmo visitorId → estado final consistente
   * (curtido OU descurtido, nunca erro de constraint única vazando como
   * 500)" (ver specs/post-engagement.md). As duas chamadas rodam via
   * Promise.all contra o MESMO store compartilhado — como nenhuma delas
   * tem um `await` real de I/O antes do ponto crítico, o event loop do
   * Node interleava exatamente no pior caso possível: as duas veem 0
   * linhas no DELETE (post ainda não curtido por ninguém) e as duas
   * tentam INSERT quase ao mesmo tempo. A implementação real
   * (PostLikeTypeOrmRepository.toggle) precisa capturar a violação da
   * constraint única na segunda tentativa e devolver `{ liked: true }`
   * em vez de deixar o erro do driver vazar.
   */
  it('duas chamadas concorrentes do mesmo (postId, visitorId), partindo de "não curtido" — nunca duplica linha nem lança erro cru', async () => {
    const postId = randomUUID()
    const visitorId = randomUUID()
    const store: FakeRow[] = []
    const repository = new PostLikeTypeOrmRepository(buildFakeDataSource(store))

    const [first, second] = await Promise.all([
      repository.toggle(postId, visitorId),
      repository.toggle(postId, visitorId),
    ])

    // Nenhuma das duas chamadas pode ter lançado — ambas resolvidas com um
    // resultado válido, nunca um QueryFailedError cru vazando como 500.
    expect(first).toEqual({ liked: true })
    expect(second).toEqual({ liked: true })
    // Estado final consistente: exatamente 1 linha, nunca duas.
    expect(store).toHaveLength(1)
    expect(store[0]).toMatchObject({ postId, visitorId })
  })

  /**
   * Mesma corrida, partindo de "já curtido" — ainda assim nunca duplica
   * nem lança erro. O critério de aceite aceita qualquer um dos dois
   * estados finais ("curtido OU descurtido"), nunca duas linhas.
   */
  it('duas chamadas concorrentes do mesmo (postId, visitorId), partindo de "curtido" — nunca duplica linha nem lança erro cru', async () => {
    const postId = randomUUID()
    const visitorId = randomUUID()
    const store: FakeRow[] = [{ id: '1', postId, visitorId }]
    const repository = new PostLikeTypeOrmRepository(buildFakeDataSource(store))

    const results = await Promise.all([
      repository.toggle(postId, visitorId),
      repository.toggle(postId, visitorId),
    ])

    for (const result of results) {
      expect(result.liked).toEqual(expect.any(Boolean))
    }
    // Nunca duas linhas pro mesmo par, mesmo sob corrida.
    const rowsForPair = store.filter(
      (row) => row.postId === postId && row.visitorId === visitorId,
    )
    expect(rowsForPair.length).toBeLessThanOrEqual(1)
  })

  it('propaga qualquer erro de banco que NÃO seja violação de unique constraint (nunca engole silenciosamente)', async () => {
    const postId = randomUUID()
    const visitorId = randomUUID()
    const unrelatedError = new Error('connection terminated unexpectedly')
    const repository = new PostLikeTypeOrmRepository(
      buildFakeDataSource([], unrelatedError),
    )

    await expect(repository.toggle(postId, visitorId)).rejects.toBe(
      unrelatedError,
    )
  })
})
