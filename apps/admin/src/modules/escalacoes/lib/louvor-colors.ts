/** Identidade visual do submenu Louvor -- accent AMBAR (diferente do
 *  indigo de MODULE_ACCENT_COLOR, Midia) pra dar identidade propria aos
 *  dois submenus de Escalacoes. */
export const LOUVOR_MODULE_ACCENT_COLOR = '#D97706'

/** Uma cor por familia de posicao -- vocal/back vocal/instrumental/
 *  ministrante tem cada uma sua cor; instrumentos individuais reaproveitam
 *  a cor "instrumental" (nao ha 6 cores dedicadas, o badge ja mostra o
 *  nome do instrumento). */
export function louvorSlotAccentColor(slot: string): string {
  if (slot === 'vocal') return '#2563EB'
  if (slot === 'back_vocal') return '#9333EA'
  if (slot === 'ministrante') return '#D97706'
  return '#059669'
}
