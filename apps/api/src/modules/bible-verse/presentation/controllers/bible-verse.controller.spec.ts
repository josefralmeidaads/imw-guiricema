import type { FastifyReply, FastifyRequest } from 'fastify'
import { describe, expect, it, vi } from 'vitest'

import type { GetBibleVersionSettingUseCase } from '../../application/use-cases/get-bible-version-setting.use-case'
import type { GetDailyVerseUseCase } from '../../application/use-cases/get-daily-verse.use-case'
import type { UpdateBibleVersionSettingUseCase } from '../../application/use-cases/update-bible-version-setting.use-case'
import type { DailyVerse } from '../../domain/entities/bible-verse.entities'
import { BibleVerseController } from './bible-verse.controller'

/** `reply` mínimo com `status`/`send` encadeáveis — o controller não usa
 *  mais nada de Fastify aqui, então instanciar o framework inteiro só pra
 *  isso seria desproporcional (as rotas de verdade não estão wired no
 *  build-test-app deste módulo). */
function fakeReply() {
  const sent: { status: number; body: unknown }[] = []
  const reply = {
    status(code: number) {
      this._status = code
      return this
    },
    send(body: unknown) {
      sent.push({ status: this._status ?? 200, body })
      return this
    },
    _status: undefined as number | undefined,
  }
  return { reply: reply as unknown as FastifyReply, sent }
}

function buildController(verse: DailyVerse | null) {
  const getDailyVerseUseCase = {
    execute: vi.fn().mockResolvedValue(verse),
  } as unknown as GetDailyVerseUseCase

  return new BibleVerseController(
    getDailyVerseUseCase,
    {} as GetBibleVersionSettingUseCase,
    {} as UpdateBibleVersionSettingUseCase,
  )
}

/**
 * Contrato de 2026-08-01: o versículo estático de reserva foi REMOVIDO — o
 * site só exibe conteúdo ao vivo. Indisponibilidade da API externa vira
 * `404`, MESMA convenção de `GET /devotionals/random`, e o site traduz os
 * dois em empty state (ver essencia-widget.tsx).
 */
describe('BibleVerseController.getDaily', () => {
  it('devolve 200 com o versículo quando há conteúdo ao vivo', async () => {
    const verse: DailyVerse = {
      reference: 'João 3:16',
      text: 'Porque Deus amou o mundo de tal maneira...',
      version: 'ntlh',
    }
    const controller = buildController(verse)
    const { reply, sent } = fakeReply()

    await controller.getDaily({} as FastifyRequest, reply)

    expect(sent).toHaveLength(1)
    expect(sent[0]!.status).toBe(200)
    expect(sent[0]!.body).toEqual(verse)
  })

  it('devolve 404 quando o use case reporta indisponibilidade — nunca um versículo estático', async () => {
    const controller = buildController(null)
    const { reply, sent } = fakeReply()

    await controller.getDaily({} as FastifyRequest, reply)

    expect(sent).toHaveLength(1)
    expect(sent[0]!.status).toBe(404)
    expect(sent[0]!.body).toEqual({ message: 'Nenhum versículo disponível' })
  })

  it('a resposta de sucesso não carrega mais o campo isFallback', async () => {
    const controller = buildController({
      reference: 'Salmos 23:1',
      text: 'O Senhor é o meu pastor...',
      version: 'ntlh',
    })
    const { reply, sent } = fakeReply()

    await controller.getDaily({} as FastifyRequest, reply)

    expect(sent[0]!.body).not.toHaveProperty('isFallback')
  })
})
