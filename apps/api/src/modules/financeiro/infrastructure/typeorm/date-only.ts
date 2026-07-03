/**
 * Converte um `Date` para uma string `YYYY-MM-DD` usando os componentes UTC
 * do objeto (nunca hora local do processo Node).
 *
 * Necessário porque colunas `type: 'date'` do Postgres recebem o `Date`
 * serializado pelo driver `pg` usando o horário local do processo — num
 * servidor em `America/Sao_Paulo` (UTC-3), meia-noite UTC de um dia vira
 * 21h do dia anterior local, e o Postgres grava a data errada (um dia antes
 * do pretendido). `z.coerce.date()` sobre um `<input type=date>` como
 * "2026-07-01" sempre produz meia-noite UTC, então extrair os componentes
 * UTC aqui é a única forma de gravar exatamente a data que o usuário digitou,
 * independente do timezone do servidor.
 */
export function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10)
}
