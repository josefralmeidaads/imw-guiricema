import { describe, expect, it } from 'vitest'

import {
  e164ToPhoneInput,
  formatPhoneInput,
  phoneInputToE164,
} from './phone-mask'

describe('formatPhoneInput', () => {
  it('string vazia continua vazia', () => {
    expect(formatPhoneInput('')).toBe('')
  })

  it('aplica a máscara progressivamente enquanto o usuário digita', () => {
    expect(formatPhoneInput('3')).toBe('(3')
    expect(formatPhoneInput('32')).toBe('(32)')
    expect(formatPhoneInput('329')).toBe('(32) 9')
    expect(formatPhoneInput('3299850')).toBe('(32) 9 9850')
    expect(formatPhoneInput('32998509807')).toBe('(32) 9 9850-9807')
  })

  it('ignora caracteres não numéricos e trunca em 11 dígitos', () => {
    expect(formatPhoneInput('(32) 9 9850-9807 extra')).toBe('(32) 9 9850-9807')
  })
})

describe('phoneInputToE164', () => {
  it('converte a máscara completa pro formato E.164 BR', () => {
    expect(phoneInputToE164('(32) 9 9850-9807')).toBe('+5532998509807')
  })
})

describe('e164ToPhoneInput', () => {
  it('é o inverso de phoneInputToE164 (roundtrip)', () => {
    const e164 = '+5532998509807'
    expect(phoneInputToE164(e164ToPhoneInput(e164))).toBe(e164)
  })
})
