# Spec: Cálculo da Cota Orçamentária

## Origem
Regra extraída literalmente da planilha oficial da igreja (`relatorio_financeiro_imw_guiricema.xlsx`, aba Instrucoes).

## Regra
```
base = dízimos + ofertas (do período)
alíquota = 19% se base > R$10.000,00, senão 15%
cota = base × alíquota
```
"Acima de" é estrito: `base == 10.000,00` exato permanece em 15%.

## Onde se aplica
1. Geração de `MonthlyReport` a partir de importação de planilha.
2. Geração de `MonthlyReport` agregando `WorshipService` já lançados no mês.
3. Lançamento manual de `MonthlyReport` pelo formulário do site — o campo é sempre calculado no backend, o front nunca envia o valor de cota, mesmo que exiba um cálculo otimista em tempo real.

## Casos de teste obrigatórios
| Dízimos | Ofertas | Base | Alíquota esperada | Cota esperada |
|---|---|---|---|---|
| R$ 8.000,00 | R$ 1.999,00 | R$ 9.999,00 | 15% | R$ 1.499,85 |
| R$ 10.000,00 | R$ 0,00 | R$ 10.000,00 (exato) | 15% | R$ 1.500,00 |
| R$ 10.500,00 | R$ 500,00 | R$ 11.000,00 | 19% | R$ 2.090,00 *(caso real, fev/2026)* |
| R$ 0,00 | R$ 0,00 | R$ 0,00 | 15% | R$ 0,00 |

## Critérios de aceite
- [x] Função de domínio pura, sem dependência de framework/banco, testável isoladamente — `domain/rules/calcular-cota-orcamentaria.ts`, coberta por `calcular-cota-orcamentaria.spec.ts` (4 testes, incluindo o limite exato de R$10.000,00)
- [x] Valor da cota é `Money` (centavos inteiros), nunca `number` de ponto flutuante — assinatura usa `Money` em toda a cadeia (`dizimos: Money, ofertas: Money`)
- [x] Campo de cota nunca é aceito vindo do body da requisição — sempre recalculado no backend, mesmo em edição manual — `packages/shared/schemas/financeiro.ts` não inclui `budgetQuoteAmount` no schema de entrada
- [x] Front exibe o valor como somente-leitura, com a alíquota aplicada visível ao lado — `Input disabled readOnly` + `Badge` com a alíquota em `relatorio-form-sheet.tsx` e no dashboard
