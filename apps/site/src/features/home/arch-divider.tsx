// Crista de 8 arcos repetidos (largura 150 cada em viewBox 1200) — evoca a
// mesma janela em arco do hero (ver hero.tsx `.arch-window`), em vez de uma
// onda genérica. O topo é desenhado uma vez (`ARCH_TOP`) e reutilizado tanto
// para o preenchimento (área abaixo dos arcos) quanto para o traço dourado
// que contorna as cristas, ecoando o stroke `#D9A441` do SVG do hero.
const ARCH_TOP =
  'M0,54 Q75,6 150,54 Q225,6 300,54 Q375,6 450,54 Q525,6 600,54 Q675,6 750,54 Q825,6 900,54 Q975,6 1050,54 Q1125,6 1200,54'
const ARCH_FILL = `${ARCH_TOP} L1200,64 L0,64 Z`

const TONE_STYLES = {
  // Hero/marquee (fundo escuro) → seção seguinte em pergaminho.
  toParchment: { bgClassName: 'bg-ink', fill: '#F7F1E3' },
  // Seção clara (ex.: notícias, fundo branco) → rodapé em azul crepúsculo.
  toInk: { bgClassName: 'bg-white', fill: '#1B2540' },
} as const

interface ArchDividerProps {
  tone?: keyof typeof TONE_STYLES
}

/**
 * Divisor entre seções usando o motivo-assinatura de janela em arco (ver
 * `apps/site/CLAUDE.md` — "elemento-assinatura ... usada como motivo
 * recorrente"). Puramente decorativo/estático (sem JS, sem animação), então
 * não há cálculo a desligar em `prefers-reduced-motion: reduce`.
 */
export function ArchDivider({ tone = 'toParchment' }: ArchDividerProps) {
  const { bgClassName, fill } = TONE_STYLES[tone]

  return (
    <div className={`flex leading-[0] ${bgClassName}`} aria-hidden="true">
      <svg
        viewBox="0 0 1200 64"
        preserveAspectRatio="none"
        className="block h-auto w-full"
      >
        <path d={ARCH_FILL} fill={fill} />
        <path
          d={ARCH_TOP}
          fill="none"
          stroke="#D9A441"
          strokeWidth={1.25}
          opacity={0.4}
        />
      </svg>
    </div>
  )
}
