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

/**
 * Converte o valor lido de volta de uma coluna `type: 'date'` do Postgres
 * para um `Date` de verdade.
 *
 * Essa é a mesma pegadinha do `toDateOnlyString` acima, só que no sentido de
 * LEITURA: o driver `pg`/TypeORM devolve colunas `type: 'date'` como STRING
 * (`"2026-07-28"`), nunca como instância de `Date` — mesmo a entity estando
 * tipada como `Date` (é uma mentira do TypeScript; em runtime é string).
 * Qualquer código que confie em `entity.someDateColumn` já ser um `Date`
 * de verdade (ex.: chamar `.toISOString()`) quebra silenciosamente ou,
 * pior, quebra só depois de ir para produção contra o Postgres real, porque
 * testes que constroem a entity manualmente com `new Date(...)` nunca
 * reproduzem essa pegadinha.
 *
 * Aceita `Date | string` (em vez de só `string`) para tolerar os dois casos:
 * valor já é um `Date` de verdade (ex.: entity construída manualmente em
 * teste) ou string vinda do driver real — em ambos os casos devolve um
 * `Date` de verdade.
 */
export function fromDateOnlyString(value: Date | string): Date {
  return value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`)
}
