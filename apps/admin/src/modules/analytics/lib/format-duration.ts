/**
 * Formata segundos como "Xm Ys" (ou só "Ys" quando dá menos de 1 minuto) —
 * usado no KPI "Tempo médio em página". Nunca segundos crus/decimais na
 * tela (ver skill `dataviz`, formato legível > precisão bruta).
 */
export function formatDurationSeconds(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(rounded / 60)
  const seconds = rounded % 60
  if (minutes === 0) return `${seconds}s`
  return `${minutes}m ${seconds}s`
}
