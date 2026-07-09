import { BookOpen, CalendarDays, Church } from 'lucide-react'

/**
 * Ticker estático — não há entidade "próximo culto" na API hoje (decisão
 * documentada no relatório da tarefa). Textos genéricos o bastante para não
 * prometer datas que não existem de fato no backend. Ícone por item (em vez
 * de repetir o mesmo símbolo três vezes) para dar identidade visual mais
 * próxima do acabamento do hero.
 */
const MARQUEE_ITEMS = [
  { icon: Church, label: 'CULTO DE CELEBRAÇÃO · DOMINGO 19H' },
  { icon: BookOpen, label: 'ESCOLA BÍBLICA TODA SEXTA · 9H' },
  { icon: CalendarDays, label: 'ACOMPANHE NOSSA AGENDA DE EVENTOS' },
]

export function Marquee() {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS]

  return (
    <div className="marquee-fade relative z-[2] overflow-hidden whitespace-nowrap bg-gold text-ink">
      <div className="marquee-track inline-flex gap-12 py-[0.6rem]">
        {items.map((item, index) => (
          <span
            key={`${item.label}-${index}`}
            className="flex items-center gap-2 font-mono text-[0.76rem] font-bold tracking-[0.04em]"
          >
            <item.icon
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  )
}
