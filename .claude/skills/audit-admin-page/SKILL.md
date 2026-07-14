---
name: audit-admin-page
description: Use ANTES de redesenhar qualquer tela de apps/admin — levanta rota, guard, dados, componentes, estados, tokens, tabelas/gráficos/formulários e riscos daquela tela, para não quebrar contrato/comportamento no redesign.
---

# Auditoria de uma tela do admin (pré-redesign)

Rodar esta auditoria antes de tocar em qualquer tela (o `frontend-refactor-specialist` chama isto no
início). Objetivo: entender o que a tela FAZ antes de mudar como ela PARECE.

## Passos
1. **Rota e guard**: achar a rota em `apps/admin/src/router.tsx` e o `RoleGuard allow=[...]`. Anotar
   quem acessa e se é `React.lazy`.
2. **Dados/comportamento**: hooks (`use-*`), `api.ts`, stores (Zustand/Redux), schema Zod
   (`@imw/shared`) usado por formulários. Anotar mutações e o fluxo de erro/sucesso.
3. **Componentes**: listar os componentes que a tela monta (locais e de `@imw/ui-kit`). Identificar
   duplicações candidatas a consolidação (ver `specs/component-inventory.md`).
4. **Estados de UI**: confirmar skeleton (formato do conteúdo), empty contextual, erro com retry.
   Eles NÃO podem sumir no redesign.
5. **Tokens**: procurar `dark:zinc-*`/`bg-white`/`text-black`/literais neutros a converter em tokens.
6. **Tabela/gráfico/formulário**: se houver, ler as specs `data-tables.md`/`charts-and-metrics.md`/
   `forms-and-filters.md` e o `CLAUDE.md` do módulo.
7. **RBAC dentro da tela**: checagens de role no componente (ex.: `canEdit` de Mídia para `user_music`).
8. **Regra de negócio**: campos calculados, revelação de dizimista, agrupamento, cota, rodízio,
   import/export, WhatsApp — anotar o que é intocável (ver o `CLAUDE.md` do módulo).
9. **Riscos**: o que pode quebrar (teste E2E acoplado, cor de gráfico, token compartilhado).

## Saída
Um resumo curto: rota/guard, dados, componentes, estados, tokens a migrar, regra de negócio a
preservar, riscos. Só então redesenhar — uma tela por vez.
