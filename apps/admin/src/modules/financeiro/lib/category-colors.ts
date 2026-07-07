/**
 * Cor semântica por categoria financeira — a MESMA categoria usa a MESMA cor
 * em qualquer gráfico do dashboard (ver skill `shadcn-dashboard-conventions`,
 * "Gráficos (Recharts)"): dízimos = azul, ofertas = roxo, oferta especial =
 * verde-azulado, missões = âmbar. Nunca atribuir cor por índice de array —
 * sempre pela chave semântica, senão a paleta "descasa" quando a ordem dos
 * dados muda (era o bug existente antes deste redesign: a pizza de composição
 * das entradas colorria por posição, não por categoria).
 */
export const INCOME_CATEGORY_COLORS: Record<string, string> = {
  Dízimos: '#2563EB', // azul
  Ofertas: '#7C3AED', // roxo
  'Oferta Especial': '#0D9488', // verde-azulado (teal)
  'Oferta Missões': '#D97706', // âmbar
}

/** Verde = entrada/positivo, vermelho = saída/negativo (mesma convenção do bar chart Entradas x Saídas). */
export const INCOME_ACCENT_COLOR = '#16A34A'
export const EXPENSE_ACCENT_COLOR = '#DC2626'
/** Dourado = destaque — a Cota Orçamentária é o exemplo canônico da skill `shadcn-dashboard-conventions`. */
export const HIGHLIGHT_ACCENT_COLOR = '#D97706'
/** Azul/roxo = neutro — usado no KPI de saldo, que não é nem entrada nem saída isolada. */
export const NEUTRAL_ACCENT_COLOR = '#2563EB'

const COTA_LABELS = new Set(['Cota Orçamentária', 'Cota Orçamentária (prévia)'])

/**
 * Mesma cor-base, opacidade decrescente por posição — regra compartilhada
 * pela paleta das SAÍDAS (`getExpenseSliceColor`) e pelo detalhamento de
 * ofertas por subtipo (`getOfferingsBreakdownColor`) — nunca arco-íris (ver
 * `admin-visual-redesign-workflow`).
 */
function withOpacityRamp(
  baseColorHex: string,
  index: number,
  total: number,
): string {
  const minOpacity = 0.35
  const maxOpacity = 1
  const denominator = Math.max(total - 1, 1)
  const opacity = maxOpacity - ((maxOpacity - minOpacity) * index) / denominator
  const alphaHex = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')
  return `${baseColorHex}${alphaHex}`
}

/**
 * Paleta das SAÍDAS: uma cor de acento só (vermelho, "verde=entrada,
 * vermelho=saída"), variando a opacidade por posição — nunca arco-íris (ver
 * `admin-visual-redesign-workflow` e o pedido do usuário de não copiar a
 * paleta "Remos"). A Cota Orçamentária é a exceção: a skill
 * `shadcn-dashboard-conventions` já a define como a categoria "destaque"
 * (dourado), então ela ganha a cor de destaque em vez de mais um tom de
 * vermelho, para se distinguir das despesas administrativas comuns.
 */
export function getExpenseSliceColor(
  label: string,
  index: number,
  total: number,
): string {
  if (COTA_LABELS.has(label)) return HIGHLIGHT_ACCENT_COLOR
  return withOpacityRamp(EXPENSE_ACCENT_COLOR, index, total)
}

/**
 * Ordem fixa dos 3 subtipos de "Ofertas" detalhados no MonthlyReport (ver
 * apps/api/src/database/entities/monthly-report.entity.ts e
 * specs/financeiro-dashboard-redesign.md) — usada só para a pizza
 * "Composição das entradas" quando o relatório tem esse detalhe disponível
 * (`offeringsCultoTotal`/`offeringsConstructionTotal`/`offeringsOtherTotal`
 * não-nulos). Mesmos rótulos usados no Formulário A (ver
 * `components/culto-form-sheet.tsx`).
 */
export const OFFERINGS_BREAKDOWN_LABELS: readonly string[] = [
  'Ofertas de Culto',
  'Ofertas Construção e Reforma',
  'Ofertas Outras',
]

/**
 * Detalhamento de "Ofertas" (roxo) em opacidade decrescente por subtipo —
 * mesma família de cor da categoria combinada (nunca uma cor nova/arco-íris
 * pra um detalhamento que é, na essência, uma subdivisão da mesma fatia).
 */
export function getOfferingsBreakdownColor(label: string): string {
  const index = OFFERINGS_BREAKDOWN_LABELS.indexOf(label)
  if (index === -1)
    return INCOME_CATEGORY_COLORS.Ofertas ?? NEUTRAL_ACCENT_COLOR
  return withOpacityRamp(
    INCOME_CATEGORY_COLORS.Ofertas ?? NEUTRAL_ACCENT_COLOR,
    index,
    OFFERINGS_BREAKDOWN_LABELS.length,
  )
}

/**
 * Cor de uma fatia da pizza "Composição das entradas" — categoria combinada
 * (`INCOME_CATEGORY_COLORS`) ou subtipo de oferta detalhado
 * (`getOfferingsBreakdownColor`), nunca por índice do array (ver comentário
 * de `INCOME_CATEGORY_COLORS` acima).
 */
export function getIncomeSliceColor(name: string): string {
  const fixed = INCOME_CATEGORY_COLORS[name]
  if (fixed) return fixed
  if (OFFERINGS_BREAKDOWN_LABELS.includes(name)) {
    return getOfferingsBreakdownColor(name)
  }
  return NEUTRAL_ACCENT_COLOR
}
