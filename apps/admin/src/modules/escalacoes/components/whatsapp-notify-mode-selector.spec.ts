import { describe, expect, it } from 'vitest'

import { isValidNotifyPhone } from './whatsapp-notify-mode-selector'

describe('isValidNotifyPhone', () => {
  it('telefone completo em E.164 (+55 + 11 dígitos) valida true — bug real 2026-07-13', () => {
    expect(isValidNotifyPhone('+5532988887777')).toBe(true)
  })

  it('11 dígitos "nus" (sem +55) também valida true', () => {
    expect(isValidNotifyPhone('32988887777')).toBe(true)
  })

  it('string vazia é inválida', () => {
    expect(isValidNotifyPhone('')).toBe(false)
  })

  it('telefone incompleto (menos de 11 dígitos) é inválido', () => {
    expect(isValidNotifyPhone('+553298888')).toBe(false)
  })

  it('telefone com dígitos a mais além do +55 + 11 é inválido', () => {
    expect(isValidNotifyPhone('+55329888877771')).toBe(false)
  })
})
