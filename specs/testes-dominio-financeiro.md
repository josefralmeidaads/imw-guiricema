# Spec: Testes de regras puras do módulo financeiro (apps/admin)

## Contexto
`apps/admin` não tem infraestrutura de teste configurada (sem `vitest.config.ts`, sem script `test` no `package.json` — `turbo run test` hoje só executa `apps/api`). O módulo `financeiro` concentra várias regras puras e sensíveis (cálculo de delta percentual, preview de cota orçamentária, formatação monetária, agregação "ao vivo" de `WorshipService`) sem nenhuma cobertura automatizada. `dashboard-financeiro-filtros.md` teve seus critérios de aceite validados só por leitura de código nesta sessão — não por teste executado.

## Objetivo
Dar a `apps/admin` a mesma cobertura de teste que `apps/api` já tem para regras de domínio, começando pelas funções puras do módulo `financeiro` (maior risco financeiro/auditoria).

## Escopo
- Configurar Vitest em `apps/admin` (espelhando `apps/api/vitest.config.ts`), adicionar script `test` no `package.json` para entrar no `turbo run test` da raiz.
- Testes unitários para:
  - `lib/delta.ts` — `calculateDeltaPercent`: caso normal (positivo/negativo), período anterior zero (deve retornar `null`, nunca `Infinity`/`NaN`), período atual zero.
  - `lib/cota-preview.ts` — `previewCotaOrcamentaria`: base exatamente R$10.000,00 (deve dar 15%, regra é "estritamente maior que"), base acima e abaixo do limite.
  - `lib/money.ts` — `formatBRL`: formato `pt-BR` esperado (`R$`, separador de milhar, duas casas decimais), valores negativos.
  - `components/dashboard-section.tsx` — `computeEffectiveTotals` (exportar a função do módulo, hoje é privada): caso com `MonthlyReport` fechado vs. caso "ao vivo" agregando `WorshipService[]`, incluindo lista vazia.

## Fora de escopo
- Testes de integração/E2E do dashboard inteiro (Playwright) — fica para uma spec futura se necessário.
- Cobertura de `apps/admin/src/modules/content` ou `auth` — este spec é só financeiro, por ser a área de maior risco (dado financeiro/auditoria).

## Critérios de aceite
- [ ] `pnpm --filter admin test` (ou `turbo run test`) executa e passa, cobrindo `delta.ts`, `cota-preview.ts`, `money.ts` e `computeEffectiveTotals`
- [ ] Caso de delta com período anterior zero tem teste explícito que assevera `null` (não `Infinity`/`NaN`)
- [ ] Caso de cota orçamentária no limite exato (R$10.000,00) tem teste explícito que assevera 15% (regra é "estritamente maior que")
