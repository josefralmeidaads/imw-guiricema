import type { ScheduleFunction } from '@imw/shared'

/** Acento único do módulo (header dos cards, gráfico) — mesma família de
 *  azul/roxo "neutro" já usada em modules/financeiro/lib/category-colors.ts,
 *  aplicada aqui a um módulo novo, não emprestada de lá. */
export const MODULE_ACCENT_COLOR = '#4F46E5'

/** Uma cor por função — dá identidade visual imediata ao badge de Projeção
 *  vs. Stories na tabela, além do ícone (ver skill dataviz, "categorical
 *  hues in fixed order"). */
export const FUNCTION_ACCENT_COLORS: Record<ScheduleFunction, string> = {
  media_projection: '#2563EB',
  media_stories: '#9333EA',
}
