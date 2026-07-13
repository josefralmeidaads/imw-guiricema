import { describe, expect, it } from 'vitest'

import { shouldProbeWebauthnAvailability } from './use-webauthn-availability'

/**
 * Prova o critério "botão 'Entrar com biometria' aparece só quando o
 * navegador suporta WebAuthn E o e-mail digitado tem ao menos uma
 * credencial cadastrada" (ver specs/webauthn-biometric-login.md) — a parte
 * de "tem credencial cadastrada" só é conhecida depois de perguntar ao
 * backend (`authentication-options`), então o que dá pra testar sem
 * @testing-library/react (não configurado neste workspace, ver
 * modules/financeiro/components/import-panel.spec.ts) é a decisão pura de
 * QUANDO vale a pena perguntar — nunca sem suporte do navegador, nunca com
 * um e-mail obviamente incompleto.
 */
describe('shouldProbeWebauthnAvailability', () => {
  it('nunca probe quando o navegador não suporta WebAuthn, mesmo com e-mail válido', () => {
    expect(shouldProbeWebauthnAvailability('jose@igreja.org', false)).toBe(
      false,
    )
  })

  it('nunca probe com e-mail vazio', () => {
    expect(shouldProbeWebauthnAvailability('', true)).toBe(false)
  })

  it('nunca probe com e-mail obviamente incompleto (sem @ ou sem domínio)', () => {
    expect(shouldProbeWebauthnAvailability('jose', true)).toBe(false)
    expect(shouldProbeWebauthnAvailability('jose@', true)).toBe(false)
    expect(shouldProbeWebauthnAvailability('jose@igreja', true)).toBe(false)
  })

  it('faz o probe quando suportado e o e-mail já tem o formato mínimo', () => {
    expect(shouldProbeWebauthnAvailability('jose@igreja.org', true)).toBe(true)
  })

  it('ignora espaços nas pontas (mesmo trim que o restante do fluxo aplica antes de chamar o backend)', () => {
    expect(shouldProbeWebauthnAvailability('  jose@igreja.org  ', true)).toBe(
      true,
    )
  })
})
