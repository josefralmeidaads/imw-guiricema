# specs/responsiveness.md — Responsividade (320px → ultrawide)

> Passada da Fase 6, mas cada tela redesenhada já nasce responsiva. Alvo do brief: 320px até ultrawide,
> **sem overflow horizontal**.

## Estado atual
- Grids do dashboard já usam `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (KPIs) e `lg:grid-cols-2`
  (composições) — bom ponto de partida.
- **Sidebar não tem variante mobile**: é fixa (`w-60`/`w-[68px]`), sem drawer. Em telas estreitas
  rouba largura. Lacuna principal.
- **Tabela de Mídia** pode ficar horizontalmente ilegível em mobile — o brief exige `ResponsiveDataList`
  (cards expansíveis em mobile, DataTable em telas grandes). Ver `specs/data-tables.md`.
- Diálogo de WhatsApp já redimensionado (`max-w-2xl`).

## Breakpoints (Tailwind default) — usar consistentemente
`sm 640` · `md 768` · `lg 1024` · `xl 1280` · `2xl 1536`. `< md` = "mobile" para fins de layout
(drawer de nav, cards em vez de tabela).

## Regras
- **Nunca overflow horizontal** no body. Conteúdo largo (tabelas, gráficos) rola dentro do próprio
  container (`overflow-x-auto`), nunca empurra a página.
- Unidades relativas, `max-w-full` em imagens/mídia.
- Sidebar → drawer (`Sheet`) em `< md`, acionado por botão no header.
- Toolbar de ações quebra em várias linhas ou vira menu "mais ações" em telas estreitas, mantendo as
  alturas padronizadas.
- Filtros (`MonthYearPicker`) empilham em mobile.
- Gráficos: `ResponsiveContainer` (já usado) + altura mínima; eixos legíveis em telas pequenas.

## Alvos de teste manual
320 (iPhone SE), 375, 414, 768 (tablet), 1024, 1440, 1920, ultrawide. Ver `specs/visual-regression-checklist.md`.

## Checklist
- [ ] Nenhuma tela gera scroll horizontal em 320px.
- [ ] Nav vira drawer em `< md`; sidebar fixa só em `≥ md`.
- [ ] Tabela de Mídia (e outras densas) = cards em mobile.
- [ ] Toolbars/filtros empilham sem quebrar alinhamento/altura.
- [ ] Gráficos e diálogos cabem na viewport pequena.
