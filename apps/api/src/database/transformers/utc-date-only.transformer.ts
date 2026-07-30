import type { ValueTransformer } from 'typeorm'

/**
 * Transformer pra colunas `type: 'date'` que recebem um `Date` "ancorado em
 * meia-noite UTC" (mesmo contrato do `DatePicker` em
 * apps/admin/src/components/date-picker.tsx e de `z.coerce.date()` nos
 * schemas Zod). Bug real encontrado ao construir a Fase 5c
 * (specs/site-v2-content-expansion.md, card "Agenda hoje"): sem este
 * transformer, o driver `pg` serializa um objeto `Date` pra coluna `date`
 * usando getters LOCAIS (`getFullYear`/`getMonth`/`getDate`), não UTC — num
 * servidor num fuso atrás de UTC (ex.: America/Sao_Paulo, UTC-3), meia-noite
 * UTC do dia 16 vira 21h local do dia 15, e a coluna salva "15" em vez de
 * "16". `to()` formata a data em UTC antes de virar string (bypassa
 * completamente a conversão local do driver); `from()` reconstrói o `Date`
 * UTC-meia-noite a partir da string `YYYY-MM-DD` que o Postgres devolve.
 */
export const utcDateOnlyTransformer: ValueTransformer = {
  to(value: Date | null): string | null {
    if (!value) return value
    return value.toISOString().slice(0, 10)
  },
  from(value: string | null): Date | null {
    if (value === null) return null
    return new Date(`${value}T00:00:00.000Z`)
  },
}
