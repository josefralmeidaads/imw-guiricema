---
name: build-responsive-admin-layout
description: Use ao tornar uma tela/parte do admin responsiva (320px→ultrawide) — drawer mobile da sidebar, grids adaptativos, tabela→cards em mobile, sem overflow horizontal.
---

# Construir layout responsivo no admin

Ver `specs/responsiveness.md` para o alvo completo. Aqui: o padrão prático.

## Breakpoints
`sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536`. Tratar `< md` como "mobile" (nav em drawer, tabela
vira cards).

## Padrões
- **Sidebar → drawer** em `< md`: usar `packages/ui-kit/sheet.tsx`, botão no header (`Menu` do Lucide),
  trap de foco e `Esc` (Radix já entrega). Os itens do drawer são os MESMOS da sidebar, condicionais
  por role (RBAC idêntico). A sidebar fixa (`w-60`/`w-[68px]`) só aparece em `≥ md`.
- **Grids**: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (KPIs), `lg:grid-cols-2` (composições) — já
  o padrão do dashboard.
- **Tabela densa → cards** em mobile (`ResponsiveDataList`): a tabela de Mídia nunca deve virar scroll
  horizontal ilegível. Card por linha/grupo, com os mesmos dados e ações permitidas por role.
- **Toolbar/filtros**: empilham em mobile, mantendo altura/raio padronizados (`h-10 rounded-lg`).
- **Sem overflow horizontal no body**: conteúdo largo rola no próprio container (`overflow-x-auto`).
- Unidades relativas, `max-w-full` em mídia, `ResponsiveContainer` nos gráficos.

## Verificação
Testar em 320/375/768/1024/1440/1920. `motion-reduce` nas transições. Larguras testadas da sidebar
preservadas (ou atualizar `e2e/financeiro/theme-and-sidebar.spec.ts` no mesmo PR).
