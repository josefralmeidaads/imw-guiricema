export type FetchStatus = 'loading' | 'success' | 'error'

export type BlockViewState = 'skeleton' | 'error' | 'empty' | 'ready'

/**
 * Decide qual dos 4 estados um bloco (KPIs, gráfico de série temporal ou
 * tabela "mais clicado") deve renderizar — os 3 primeiros são os estados de
 * UI obrigatórios do CLAUDE.md raiz (skeleton/empty/erro-com-retry), o 4º é
 * o conteúdo de verdade. Extraído como função pura e reaproveitado pelos 3
 * blocos de `components/` (mesmo dado de entrada — `status` do hook +
 * "a lista veio vazia" —, calculado de forma diferente em cada bloco: linhas
 * de summary para KPIs/gráfico, linhas de top-clicks para a tabela).
 */
export function resolveViewState(
  status: FetchStatus,
  isEmpty: boolean,
): BlockViewState {
  if (status === 'loading') return 'skeleton'
  if (status === 'error') return 'error'
  if (isEmpty) return 'empty'
  return 'ready'
}
