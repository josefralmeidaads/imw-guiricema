---
name: cota-orcamentaria-rule
description: Use sempre que implementar, alterar ou revisar qualquer código que calcule a Cota Orçamentária da igreja (geração de MonthlyReport, formulário de lançamento manual, parser de planilha). Garante que a regra de negócio real da igreja seja aplicada de forma idêntica em todos os pontos do sistema.
---

# Regra: Cota Orçamentária

Extraída literalmente da planilha oficial (`relatorio_financeiro_imw_guiricema.xlsx`, aba Instrucoes):

> "a COTA ORÇAMENTÁRIA é calculada sobre DÍZIMOS + OFERTAS; acima de R$ 10.000,00 aplica 19%, caso contrário aplica 15%."

## Especificação exata
- **Base** = `dízimos + ofertas` do período (mês, no Relatório Mensal).
- Se `base > 10.000,00` → alíquota **19%**.
- Caso contrário (`base <= 10.000,00`) → alíquota **15%**.
- "Acima de" é **estrito**: base exatamente igual a R$10.000,00 fica em 15%, não em 19%.
- O valor da cota nunca é digitado pelo usuário — é sempre calculado e exibido como somente-leitura, tanto no formulário manual quanto no resultado de importação de planilha.

## Caso de teste de referência (dado real, fev/2026)
- Dízimos: R$ 10.500,00 · Ofertas: R$ 500,00 → base R$ 11.000,00 → **19%** → cota R$ 2.090,00 (bate com o relatório real da igreja).

## Onde essa regra deve viver
Função pura em `apps/api/src/modules/financeiro/domain/rules/calcular-cota-orcamentaria.ts`, sem dependência de framework, banco ou HTTP — chamada pelos três pontos de entrada (import de planilha, agregação de cultos, lançamento manual). Nunca duplicar essa lógica no front além de uma exibição otimista (o valor final e oficial é sempre o que o backend calcula).

## Checklist ao tocar este código
- [ ] A alíquota muda em `base > 10.000`, não em `base >= 10.000`?
- [ ] O valor de cota está em `Money` (centavos inteiros), não `number` flutuante?
- [ ] Existe teste cobrindo os 3 casos: base < 10k, base == 10k exato, base > 10k?
- [ ] O campo de cota no formulário está desabilitado/somente-leitura?
