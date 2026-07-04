import { Sparkle } from 'lucide-react'

/**
 * Ticker estático — não há entidade "próximo culto" na API hoje (decisão
 * documentada no relatório da tarefa). Textos genéricos o bastante para não
 * prometer datas que não existem de fato no backend.
 */
const MARQUEE_ITEMS = [
  'CULTO DE CELEBRAÇÃO · DOMINGO 19H',
  'ESCOLA BÍBLICA TODA SEXTA · 9H',
  'ACOMPANHE NOSSA AGENDA DE EVENTOS',
]

export function Marquee() {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS]

  return (
    <div
      className="relative z-[2] overflow-hidden whitespace-nowrap bg-gold text-ink"
      aria-hidden="false"
    >
      <div className="marquee-track inline-flex gap-12 py-[0.55rem]">
        {items.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="flex items-center gap-2 font-mono text-[0.76rem] font-bold tracking-[0.04em]"
          >
            <Sparkle
              className="h-3 w-3"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}
