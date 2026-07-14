import { describe, expect, it } from 'vitest'

import { buildPendingCommentNotificationEmail } from './build-pending-comment-notification-email'

const ADMIN_URL = 'https://admin.imwguiricema.com.br'

describe('buildPendingCommentNotificationEmail', () => {
  it('assunto contém o título do post', () => {
    const { subject } = buildPendingCommentNotificationEmail({
      postTitle: 'Culto de domingo',
      authorName: 'Maria',
      commentContent: 'Que bênção!',
      adminUrl: ADMIN_URL,
    })

    expect(subject).toContain('Culto de domingo')
  })

  it('corpo contém autor, trecho do comentário e link pra moderação', () => {
    const { html } = buildPendingCommentNotificationEmail({
      postTitle: 'Culto de domingo',
      authorName: 'Maria',
      commentContent: 'Que bênção!',
      adminUrl: ADMIN_URL,
    })

    expect(html).toContain('Maria')
    expect(html).toContain('Que bênção!')
    expect(html).toContain(`${ADMIN_URL}/conteudo`)
  })

  it('trunca comentário longo em ~200 caracteres, com reticências', () => {
    const longComment = 'a'.repeat(300)
    const { html } = buildPendingCommentNotificationEmail({
      postTitle: 'Post',
      authorName: 'Maria',
      commentContent: longComment,
      adminUrl: ADMIN_URL,
    })

    expect(html).not.toContain('a'.repeat(300))
    expect(html).toContain('a'.repeat(200))
    expect(html).toContain('…')
  })

  it('comentário curto não é truncado nem ganha reticências', () => {
    const { html } = buildPendingCommentNotificationEmail({
      postTitle: 'Post',
      authorName: 'Maria',
      commentContent: 'Curto',
      adminUrl: ADMIN_URL,
    })

    expect(html).toContain('Curto')
    expect(html).not.toContain('…')
  })
})
