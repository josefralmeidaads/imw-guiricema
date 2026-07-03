const MONTHS_PT_BR = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
]

/**
 * Formata uma data ISO em "DD MÊS" (ex. "28 JUL"), igual ao mockup.
 * Usa getters UTC de propósito: `eventDate` chega como data (sem
 * significado de fuso), então evita que o dia mude por causa do
 * deslocamento do fuso local do navegador.
 */
export function formatEventDate(iso: string): string {
  const date = new Date(iso)
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = MONTHS_PT_BR[date.getUTCMonth()] ?? ''
  return `${day} ${month}`.trim()
}
