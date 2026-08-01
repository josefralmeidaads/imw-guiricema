import { describe, expect, it } from 'vitest'

import { isValidTemplateChoice } from './whatsapp-message-template-selector'

/**
 * Espelha o `.min(1)` de `whatsAppCustomMessageSchema` (packages/shared)
 * DEPOIS do `.trim()` — sem isso o usuário só descobriria a regra no 400 do
 * backend, com o diálogo já fechado no meio do fluxo de envio.
 */
describe('isValidTemplateChoice', () => {
  it('libera sempre com o template pronto, mesmo sem texto digitado', () => {
    expect(isValidTemplateChoice('default', '')).toBe(true)
    expect(isValidTemplateChoice('default', '   ')).toBe(true)
  })

  it('exige texto de verdade quando a opção é escrever agora', () => {
    expect(isValidTemplateChoice('custom', 'Boa noite, família!')).toBe(true)
  })

  it('trata texto só de espaços/quebras como vazio — mesmo trim do Zod', () => {
    expect(isValidTemplateChoice('custom', '')).toBe(false)
    expect(isValidTemplateChoice('custom', '   ')).toBe(false)
    expect(isValidTemplateChoice('custom', '\n\t  ')).toBe(false)
  })
})
