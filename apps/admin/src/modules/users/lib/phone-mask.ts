const NON_DIGITS = /\D/g

/**
 * Aplica a máscara `(99) 9 9999-9999` progressivamente enquanto o usuário
 * digita — nunca exige que os 11 dígitos já estejam completos. Usado no
 * `onChange` do campo de telefone (ver create-user-sheet.tsx e
 * edit-user-profile-sheet.tsx).
 */
export function formatPhoneInput(raw: string): string {
  const digits = raw.replace(NON_DIGITS, '').slice(0, 11)
  const ddd = digits.slice(0, 2)
  const firstDigit = digits.slice(2, 3)
  const middle = digits.slice(3, 7)
  const end = digits.slice(7, 11)

  let result = ''
  if (ddd) result += `(${ddd}`
  if (ddd.length === 2) result += ') '
  if (firstDigit) result += `${firstDigit} `
  if (middle) result += middle
  if (end) result += `-${end}`
  return result.trim()
}

/** Converte a máscara pro formato E.164 BR salvo no backend (ver
 *  packages/shared/schemas/user.ts, brazilianPhoneE164Schema). */
export function phoneInputToE164(masked: string): string {
  const digits = masked.replace(NON_DIGITS, '')
  return `+55${digits}`
}

/** Caminho inverso — usado pra pré-preencher o campo mascarado a partir do
 *  E.164 salvo (ex.: abrir o Sheet de edição de um usuário existente). */
export function e164ToPhoneInput(e164: string): string {
  const digits = e164.replace(/^\+55/, '')
  return formatPhoneInput(digits)
}
