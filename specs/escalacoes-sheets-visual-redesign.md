# Redesign visual — Sheets de Escalações (Mídia)

## Contexto

Pedido do usuário: aplicar o polimento visual do preset shadcn.ui "Rhea"
(`https://ui.shadcn.com/create?preset=b27GcrRo`) aos dois Sheets de
Escalações (Mídia):

- `apps/admin/src/modules/escalacoes/components/schedule-assignment-form-sheet.tsx`
  ("Nova escalação"/"Editar escalação")
- `apps/admin/src/modules/escalacoes/components/generate-schedule-sheet.tsx`
  ("Gerar escala do mês")

Continuação da iniciativa `specs/admin-native-controls-to-shadcn.md`
(Fases 0-3 já commitadas: Calendar/Popover/Tooltip no ui-kit, DatePicker,
variantes neutras do Button). Este spec cobre uma etapa nova e mais ampla:
não é troca de controle nativo, é refinamento visual (ícones, efeitos,
arredondamento, agrupamento em cards) dos dois Sheets citados.

## Decisão de paleta (confirmada com o usuário)

O preset Rhea usa base **Neutral** (sem acento colorido). O admin já adotou
formalmente o preset "Blue" (`b1avsYXFi`, ver `apps/admin/src/index.css`,
comentário "Fase 2 do redesign shadcn.io") em **todo o app** — `primary`/
`info`/`ring`/`chart-1..5` são azuis, no light e no dark. Recriar a paleta
Neutral só nesses 2 arquivos deixaria essas telas destoando do resto do
admin.

**Decisão**: manter a paleta azul (`primary`/`info`/tokens semânticos já
existentes) — importar da referência só a qualidade visual (raio de borda,
ícones, efeitos, agrupamento em seções, profundidade sutil), não a cor.
Nenhuma cor neutra literal nova (`bg-white`, `bg-zinc-*` etc. continuam
proibidos, ver `apps/admin/CLAUDE.md`/`packages/ui-kit/CLAUDE.md`).

## O que a referência tem que hoje falta nos 2 Sheets

Olhando o print da referência (dashboard financeiro, cards "Transfer Funds"/
"Upcoming Payments"):

1. **Campos agrupados em seções com card próprio** (borda + fundo + raio
   grande), não soltos um embaixo do outro como hoje.
2. **Ícone contextual junto de cada seção/label relevante** (não só dentro
   do trigger do DatePicker, que já tem `CalendarDays`).
3. **Raio de borda generoso** nos cards/seções internas — o app já adotou
   radius "Large" (`rounded-xl`, 0.75rem) como padrão de card (ver
   `index.css`), então as novas seções internas destes Sheets devem seguir
   esse mesmo raio, não inventar um novo.
4. **Leve profundidade** (sombra sutil, ex. `shadow-sm`) nas seções
   agrupadas, mesmo tratamento já usado em `SectionCardHeader`
   (`escalacoes/components/section-card-header.tsx`) — reaproveitar esse
   componente/padrão existente em vez de criar um novo do zero.
5. Botões e inputs já estão no padrão certo (Button/DatePicker/Select do
   ui-kit, Fases 0-2) — não recriar, só encaixar dentro das novas seções.

## Escopo — só os 2 arquivos citados

Não é redesign do app inteiro, nem de outro Sheet, nem da tabela/gráfico ao
redor. Zero mudança em:

- `createScheduleAssignmentSchema`/Zod resolver, nomes de campo, payload de
  mutação (`createAssignment`/`updateAssignment`/geração mensal).
- RBAC (quem alcança esses Sheets já é decidido em `midia-schedule-table.tsx`
  — `canEdit` — não mexer).
- Contrato de data UTC-meia-noite do `DatePicker` (`toUtcMidnight`/
  `fromUtcMidnight`).
- Lógica de pareamento inicial, exclusões de pareamento, sábados
  excepcionais, contagem de pareamento possível (`countPossiblePairings`) —
  ver `apps/admin/src/modules/escalacoes/CLAUDE.md` antes de tocar
  `generate-schedule-sheet.tsx`, é o arquivo mais denso do módulo.

## Aceite

- Os 2 Sheets ficam visualmente mais ricos (seções agrupadas, ícones,
  sombra sutil) sem sair da paleta azul do resto do admin.
- `pnpm --filter @imw/admin typecheck` / `lint` / `test -- --run` limpos.
- Nenhum campo, validação, payload ou checagem de role muda de
  comportamento — só apresentação.
- Verificação visual manual (dev server) confirma o resultado antes do
  commit.
