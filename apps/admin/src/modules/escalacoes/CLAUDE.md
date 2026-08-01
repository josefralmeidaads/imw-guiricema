# apps/admin/src/modules/escalacoes — Módulo Escalações (front)

Escopo do subagent `escalacoes-specialist`. Hoje cobre só o submenu Mídia (Projeção/Stories); Louvor (Vocal) é uma tela placeholder sem chamada de API.

## O que vive aqui
- `midia-schedule-page.tsx` (`/escalacoes/midia`) — filtro mês/ano, tabela, gráfico de distribuição, Sheet de lançamento manual/edição, Sheet de confirmação pré-geração, `AlertDialog` de exclusão.
- `louvor-placeholder-page.tsx` (`/escalacoes/louvor`) — só `EmptyState`, sem hook nem chamada de API.
- `components/midia-schedule-table.tsx` — tabela agrupada por `Culto Data` (uma linha por data, não por pessoa/função — ver `groupByServiceDate()`), célula "Escalação" empilha pessoa/função/badge de origem de todo mundo daquela data, botões Baixar/Importar/Gerar/WhatsApp/Adicionar. Todos os botões de ação da toolbar compartilham a mesma altura (`TOOLBAR_BUTTON_CLASS`, `h-10`) — largura livre por conteúdo, nunca `w-*` fixo; a ação primária ("Adicionar escalação", `Button` do ui-kit) recebe `h-10` via `className` pra bater com a mesma altura. Barra de seleção em lote (checkbox por linha + "Selecionar tudo") com `AlertDialog` dedicado pra exclusão em lote.
- `components/schedule-assignment-form-sheet.tsx` — Sheet de criação/edição manual, `zodResolver(createScheduleAssignmentSchema)`.
- `components/generate-schedule-sheet.tsx` — passo de confirmação **obrigatório antes de gerar**: capacidade por pessoa (Ambos/Só Projeção/Só Stories, pré-preenchida da última geração) + lista repetível de duplas fixas (pareamento inicial, ver seção própria abaixo) + sábados excepcionais opcionais + checkbox "Gerar a partir de hoje" (só aparece quando o mês/ano selecionados são o mês corrente) + checkbox "Sobrescrever escala já gerada deste mês, se houver" (desmarcado por padrão — ver nota de `overwrite` no `CLAUDE.md` do backend do módulo).
- `components/section-card-header.tsx` — header de card compartilhado (ícone em caixa de acento + título + descrição, com divisor), usado pela tabela e pelo gráfico — mesmo padrão visual do `SectionCardHeader` privado de `modules/financeiro/components/dashboard-section.tsx`, mas com tokens semânticos (nunca `dark:bg-zinc-*` literal).
- `lib/colors.ts` — `MODULE_ACCENT_COLOR` (indigo, usado no header dos cards e nas barras do gráfico) e `FUNCTION_ACCENT_COLORS` (uma cor por função, usada no badge da tabela).
- `lib/months.ts` — `MONTHS` (pt-BR, índice 0 = Janeiro), compartilhado entre o Sheet de geração e o header da tabela.
- `lib/pairing-count.ts` — `countPossiblePairings(candidates, usedIds?)`, função pura que conta quantas combinações (Projeção, Stories) AINDA são possíveis dado o pool, a capacidade atual, e quem já foi usado em duplas já adicionadas à lista (`usedIds`); alimenta o contador exibido acima da lista de duplas no `GenerateScheduleSheet`.
- `components/schedule-distribution-chart.tsx` — barra horizontal (Recharts) com total de linhas por pessoa no período — só renderiza com dado (sem chart vazio, ver skill `dataviz`).
- `hooks/use-schedule-assignments.ts` — CRUD + geração, recarrega do servidor após toda mutação (não atualiza estado local otimisticamente — ver comentário no arquivo).
- `hooks/use-eligible-users.ts` — lista de `user_music` ativos + capacidade atual, via `GET /escalacoes/schedule-assignments/eligible-users` (**nunca** `GET /admin/users`, que é `super_admin`-only e devolveria 403 pra `content_admin`).

## Regra de UI que não pode quebrar: `user_music` nunca vê botão de mutação
`user_music` só enxerga a tabela, o gráfico e o botão "Baixar planilha" — nenhum botão de "Gerar escala do mês", "Importar planilha", "Adicionar escalação", editar ou excluir renderiza pra esse role (`canEdit` em `midia-schedule-table.tsx`, calculado de `useAuth().user?.role`). Isso é só UX: o backend também recusa (403) qualquer `POST`/`PATCH`/`DELETE`/`generate`/`import` desse role — ver `apps/api/src/modules/escalacoes/CLAUDE.md` e a skill `rbac-guard-checklist`.

## Sidebar
Primeiro módulo do admin com submenu — `SidebarNavGroup` (`apps/admin/src/components/layout/sidebar/sidebar-nav-group.tsx`) envolve os dois itens (`Mídia`, `Louvor (Vocal)`) dentro do item pai "Escalações". Ver nota sobre isso em `apps/admin/CLAUDE.md`.

## Geração automática — sempre passa pelo passo de confirmação
Botão "Gerar escala do mês" **nunca** chama `generateMonthlyScheduleRequest` direto — abre `GenerateScheduleSheet` primeiro (ver `.claude/skills/escala-rodizio-mensal/SKILL.md`, "Capacidade por pessoa": o editor confirma/ajusta capacidade de cada pessoa e pode informar sábados excepcionais antes de confirmar). Erros tratados com toast específico: `409` ("este mês já tem escala gerada") e `400` ("nenhum usuário apto a essa função"). Depois de gerar, cada linha pode ser editada/excluída manualmente pelo mesmo Sheet/tabela — geração, lançamento manual e importação convergem pro mesmo dado.

**Bug real (2026-07-13): 409 com a tabela mostrando "vazio".** `useScheduleAssignments.generateSchedule()` só chamava `reload()` no caminho de sucesso — diferente de `deleteManyAssignments`, que já recarrega no `catch`. Numa sessão de testes com múltiplas gerações/exclusões em sequência, isso deixava a tabela presa num snapshot desatualizado (podendo parecer "vazia") mesmo quando o backend já tinha estado real (e um 409 genuíno) pro mês — o `existsAnyForMonth` do backend estava correto o tempo todo (ver `apps/api/.../CLAUDE.md`, mesma seção). Fix: `reload()` agora também roda no `catch` de `generateSchedule`, então um 409/400 sincroniza a tabela com o servidor imediatamente, mostrando as linhas reais que causaram o conflito em vez de manter a tela num estado contraditório.

## Importação de planilha
Botão "Importar planilha" abre um `<input type="file">` nativo (sem dropzone/fila — arquivo pequeno, processamento síncrono no backend). Resultado sempre mostra quantas linhas foram lançadas e lista os erros por linha (nunca um erro genérico que esconde qual linha falhou).

## Pareamento inicial — múltiplas duplas
`GenerateScheduleSheet` mantém uma **lista repetível** de duplas fixas (`PairingRow[]`, estado local com `key` estável) — mesmo padrão visual/UX de "+ Adicionar sábado" já usado no mesmo arquivo: botão "Adicionar dupla" cria uma linha vazia, cada linha tem 2 Selects (Projeção/Stories) + input de rodadas (1-12, default 1) + botão remover (`Trash2`). Os Selects de cada linha filtram as opções dinamicamente: cada um só lista quem tem capacidade pra aquela função **e** ainda não foi escolhido em NENHUMA outra linha da lista (generaliza a antiga exclusão "só da outra metade da mesma dupla" pra "todo mundo já usado em qualquer dupla adicionada") — o backend valida de novo, pra quem chamar a API direto. Usa o sentinela `AUTO_PAIRING_VALUE` porque o Radix Select não aceita `value=""`. Confirmar com uma linha tendo só um dos dois Selects preenchido dispara um toast de erro — cada dupla é tudo-ou-nada; uma linha com os dois Selects ainda em "Automático" (nunca tocada) é silenciosamente ignorada no envio, igual a uma data de sábado vazia. O input de rodadas só aparece depois que as duas pessoas da linha foram escolhidas. **Atenção ao texto**: as rodadas de cada dupla ficam ESPALHADAS uniformemente pelo mês (1ª, última e pontos intermediários), nunca um bloco consecutivo a partir da 1ª — já houve bug real de expectativa do usuário por causa de um texto ambíguo aqui (ver `specs/escalacoes-midia-rodizio.md`, "Validação v7"). **Não-negociável**: a mesma dupla nunca é escalada em duas rodadas consecutivas — se o `roundCount` pedido não couber no mês sem adjacência (ou colidir e não sobrar espaço livre), o backend rejeita com `400` e um toast explicando o motivo. Ver skill `escala-rodizio-mensal`, "Pareamento inicial — múltiplas duplas".

## Exclusões de pareamento — ortogonal às duplas fixas
Seção "Exclusões de pareamento (opcional)" no `GenerateScheduleSheet`, logo abaixo de "Pareamento inicial" e acima de "Sábados excepcionais" — mesmo padrão visual/UX de lista repetível (`ExclusionRow[]`, `key` estável, botão "Adicionar exclusão"/`Trash2`). Cada linha tem 2 Selects (qualquer pessoa do pool elegível, **sem filtro de capacidade** — exclusão é sobre a pessoa, não a função) + botão remover; cada Select de uma linha só exclui quem já foi escolhido no OUTRO Select DA MESMA linha (não filtra contra outras linhas — múltiplas exclusões podem compartilhar pessoas, ex.: "José exclui Otávio" e "Larissa exclui Otávio" ao mesmo tempo). Linha com só um dos dois Selects preenchido dispara toast de erro ao confirmar (mesmo padrão tudo-ou-nada do pareamento inicial); linha totalmente vazia é ignorada silenciosamente no envio. Enviado como `pairingExclusions` no payload de `generateMonthlyScheduleRequest`. **Nunca afeta as duplas fixas** — só o rodízio livre; o backend valida e rejeita (400) se o editor tentar excluir as mesmas duas pessoas de uma dupla fixa já configurada, ou zerar totalmente uma função numa rodada livre. Ver skill `escala-rodizio-mensal`, "Exclusões de pareamento", e `apps/api/.../CLAUDE.md`.

## Gerar a partir de hoje
Checkbox "Gerar a partir de hoje" no `GenerateScheduleSheet`, visível só quando o `month`/`year` selecionados na tela correspondem ao mês/ano corrente (comparação com `new Date()` feita no próprio componente) — não faz sentido esse checkbox pra gerar um mês passado ou futuro. Controla `fromToday` no payload de `POST .../generate`: o algoritmo continua calculando o mês inteiro (preserva a matemática de anti-repetição), só não persiste as linhas cuja `serviceDate` já passou. Nunca afeta a detecção de conflito (`409`/`overwrite`), que continua olhando pro mês inteiro.

## Envio de WhatsApp da escala — 3 modos
**Atualização (2026-07-13): o botão "Enviar por WhatsApp" (canal Twilio síncrono) foi ocultado da toolbar a pedido do usuário.** `components/whatsapp-notify-dialog.tsx` (diálogo Twilio) e o botão que o abria em `midia-schedule-table.tsx` deixaram de ser renderizados — motivo: o canal alternativo (abaixo) agora cobre os 3 modos de envio com progresso em tempo real, então o Twilio síncrono ficou sem UI própria por ora. **Não foi removido**: `NotifyScheduleWhatsAppUseCase`/rota `.../notify-whatsapp` continuam existindo intactos no backend, `hooks/use-schedule-assignments.ts` ainda expõe `notifyWhatsApp` (só não é mais consumido por `midia-schedule-page.tsx`), e `whatsapp-notify-dialog.tsx` não foi deletado — só parou de ser importado/renderizado, pra não perder o trabalho caso seja reativado. Reativar é só voltar a importar e renderizar o botão + diálogo em `midia-schedule-table.tsx`.

O diálogo do canal alternativo (`components/whatsapp-web-notify-dialog.tsx`) continua com 3 estágios: seleção de modo (`components/whatsapp-notify-mode-selector.tsx`, compartilhado com o diálogo Twilio oculto acima), confirmação (texto ajustado ao modo escolhido) e, por fim, a lista de resultado por pessoa (Enviado/Pulado/Erro, com o motivo quando houver) — ver a skill `whatsapp-schedule-notification` e `specs/escalacoes-whatsapp-notificacao.md`. Só funciona de verdade (mídia anexada) com o backend publicamente acessível, nunca em `localhost`/IP de LAN. **Diálogo redimensionado (2026-07-13)**: `AlertDialogContent` recebe `className="max-w-2xl"` (era o `max-w-sm` default do ui-kit) — puramente visual, os 3 estágios do MESMO `AlertDialogContent` (é um único elemento com conteúdo condicional por stage, nunca 3 componentes) recebem o mesmo tratamento de tamanho, não só o primeiro.

Os 3 modos (`individual`/`full-to-number`/`full-to-all`, ver a skill) valem pros dois diálogos (Twilio oculto e canal alternativo) — o seletor de modo é o MESMO componente nos dois. "Completa para um número" mostra um campo de telefone (reaproveita `e164ToPhoneInput`/`phoneInputToE164` de `modules/users/lib/phone-mask.ts`, mesma máscara do cadastro de usuário) antes de liberar o botão "Continuar"; "Completa para todos" pula direto pra confirmação. `hooks/use-schedule-assignments.ts` (`notifyWhatsApp`/`notifyWhatsAppWeb`) repassa `mode`/`phone` pro backend sem validação adicional própria além da máscara — a validação de negócio (telefone obrigatório no modo `full-to-number`) é sempre do Zod compartilhado (`notifyScheduleWhatsAppSchema`).

### Formato do anexo em "Completa p/ um número" — PDF ou planilha (2026-07-13)
EXCLUSIVO dos modos `full-to-number`/`full-to-group` e EXCLUSIVO do diálogo do canal alternativo (`whatsapp-web-notify-dialog.tsx`) — o diálogo Twilio oculto não ganhou essa opção (não foi pedido, e está sem UI própria mesmo). `WhatsAppNotifyModeSelector` ganhou os props opcionais `attachmentFormat`/`onAttachmentFormatChange`: só renderiza o seletor "PDF" / "Planilha (.xlsx)" quando `mode` é `full-to-number` ou `full-to-group` **e** os dois props vierem preenchidos — como `whatsapp-notify-dialog.tsx` (Twilio) nunca os passa, ele continua idêntico a antes, sempre PDF. `WhatsAppWebNotifyDialog` guarda o estado local (`attachmentFormat`, default `'pdf'`, resetado ao fechar) e repassa como 3º argumento de `startSend` → `notifyWhatsAppWeb` (hook) → `notifyScheduleWhatsAppWebRequest` (api.ts) → `POST .../notify-whatsapp-web` (`attachmentFormat` no body, Zod default `'pdf'` se ausente — compatível com quem chama sem o campo). O texto de confirmação (`fullToNumberDescription`/`fullToGroupDescription`) muda dinamicamente conforme o formato escolhido ("Um único PDF" vs. "Uma única planilha (.xlsx)"). Ver `apps/api/.../CLAUDE.md`, seção "Formato do anexo em full-to-number".

### 4º modo `full-to-group` — envio pra um GRUPO do WhatsApp, EXCLUSIVO do diálogo do canal alternativo (2026-07-13)
Grupo nunca aparece no diálogo Twilio (`whatsapp-notify-dialog.tsx`) — a API oficial não suporta enviar pra grupo de terceiros (ver skill `whatsapp-schedule-notification`). `WhatsAppNotifyModeSelector` ganhou os props opcionais `groups`/`groupsStatus`/`groupId`/`onGroupIdChange`: o card de modo "Grupo" só entra na lista quando `groups`/`onGroupIdChange` vêm preenchidos — hoje só `whatsapp-web-notify-dialog.tsx` os passa, então o card nunca aparece no diálogo Twilio (reforça em código a exclusividade, além do `400` que o backend já garante). Novo hook `modules/whatsapp-web/hooks/use-whatsapp-web-groups.ts` (`useWhatsAppWebGroups(enabled)`) busca `GET /whatsapp-web/groups` assim que o diálogo abre (`enabled = open`, não só quando o modo "Grupo" é escolhido — a lista já vem pronta se/quando o usuário trocar de modo), expondo `status: 'idle' | 'loading' | 'success' | 'error'` pro Select mostrar placeholder/erro (nunca finge lista vazia como se fosse um fato confirmado, ver "Estados de UI obrigatórios" do CLAUDE.md raiz). `groupId` é repassado como 4º argumento de `startSend` → `notifyWhatsAppWeb` (hook) → `notifyScheduleWhatsAppWebRequest` (api.ts) → `POST .../notify-whatsapp-web`. Ver `apps/api/.../CLAUDE.md`, seção "Envio pra um GRUPO do WhatsApp".

### Bug real corrigido (2026-07-13): botão "Continuar" nunca habilitava no modo "Completa p/ um número"
`isValidNotifyPhone` (`whatsapp-notify-mode-selector.tsx`) comparava contra exatamente 11 dígitos depois de remover não-dígitos — mas `phone` chega ali já em E.164 completo (`+55` + 11 dígitos via `phoneInputToE164`), então a contagem sempre dava 13 e a regex nunca validava, deixando o botão "Continuar" sempre desabilitado nesse modo, com qualquer telefone digitado. Corrigido removendo o prefixo `+55` antes de contar os dígitos. Não existia teste pra essa função antes (`whatsapp-notify-mode-selector.spec.ts` é novo) — foi assim que o bug passou despercebido; qualquer mudança futura na validação de telefone deste seletor precisa manter esse teste cobrindo o formato E.164 completo.

## Polimento visual (2026-07-13) — puramente estético, zero mudança de comportamento
Pedido do usuário depois de ver a tela em produção. Decisões que outras telas do admin devem seguir
daqui pra frente:
- **Badge de status alinhado à toolbar**: `WhatsAppWebStatusIndicator` (`modules/whatsapp-web/components/whatsapp-web-status-indicator.tsx`) agora usa `h-10 rounded-lg` no `Badge` e nos botões "Reconectar"/"Desconectar" — mesma altura e raio de borda do `TOOLBAR_BUTTON_CLASS` da tabela, em vez do `rounded-full`/altura menor de antes. Qualquer badge de status colocado ao lado de botões de toolbar em outra tela deve seguir o mesmo padrão (nunca deixar o badge com altura própria diferente dos botões vizinhos).
- **Novo `Checkbox` em `packages/ui-kit`** (`components/checkbox.tsx`, `@radix-ui/react-checkbox`) — usado pela seleção em lote de `midia-schedule-table.tsx` (linha por linha + cabeçalho com suporte a `indeterminate`) em vez do `<input type="checkbox">` nativo antigo. Estado marcado usa `ink`/`bg` (tokens opostos entre si nos dois temas), nunca cor literal. Preferir este componente em qualquer seleção em lote nova no admin, em vez de reintroduzir `<input type="checkbox">` cru.
- **Zebra striping na tabela**: linhas pares de `midia-schedule-table.tsx` recebem `bg-subtle/50` (mais `hover:bg-subtle` no lugar do hover padrão) pra facilitar a leitura por rodada — mesmo princípio pode ser reaproveitado em outras tabelas longas do admin.
- **`MonthYearFilter` agrupado num card com ícone** (`components/month-year-filter.tsx`) — os dois `Select` soltos viraram um único card (`border border-border rounded-xl`) com um ícone `Calendar` em caixa de acento (mesmo padrão de `SectionCardHeader`, reaproveitando `MODULE_ACCENT_COLOR`), separador vertical entre o ícone e os selects. Referência para qualquer outro filtro de período no admin que hoje seja só `Select`s soltos.
- **`SectionCardHeader`**: ícone em caixa de acento ganhou `shadow-sm` + leve `scale-105` no hover do card (exige a classe `group` no `Card` consumidor — ver `midia-schedule-table.tsx`/`schedule-distribution-chart.tsx`); espaçamento entre título/descrição levemente maior.
- **Sidebar** (`components/layout/sidebar/*`, fora do módulo Escalações mas no mesmo lote de polimento): itens de navegação e o grupo "Escalações" ganharam `rounded-lg` (era `rounded-md`), `hover:translate-x-0.5` e uma barrinha de acento à esquerda (`bg-info`) no item/grupo ativo — tudo com guarda `motion-reduce:*`. Larguras expandido/colapsado (`w-60`/`w-[68px]`) não mudaram (há teste E2E, `e2e/financeiro/theme-and-sidebar.spec.ts`, que depende desses valores).

## Sobrescrever geração e exclusão em lote
Marcar "Sobrescrever" no `GenerateScheduleSheet` muda o label do botão pra "Sobrescrever e gerar" e faz o backend limpar (soft delete) **toda** a rodada daquele mês antes de gerar de novo — inclusive uma eventual linha de domingo que só aparece na listagem do mês seguinte (ver a pegadinha `roundFridayDate` vs `serviceDate` no `CLAUDE.md` do backend). "Sobrescrever" continua sendo a forma de limpar um mês inteiro de uma vez, mas deixou de ser a única saída pra uma linha órfã: excluir manualmente qualquer linha da tabela agora também é seguro (ver abaixo).

Exclusão em lote (`deleteManyAssignments`) é `Promise.all` de um `DELETE` por id selecionado — não existe rota de lote no backend. Falha parcial recarrega a lista do servidor em vez de tentar reconciliar o estado local. **Atualização**: cada `DELETE` agora exclui a rodada inteira daquela pessoa/função (sexta+domingo+sábado excepcional, não só a linha do id clicado) — o backend faz esse cascade (`softDeleteRound`), então excluir a linha visível de um mês já resolve o cenário de linha órfã de virada de mês sem precisar de "Sobrescrever".

## Fase 4 do redesign shadcn.io (2026-07-14) — casca visual, zero mudança de contrato/lógica
Escopo: `/escalacoes/midia` (prioridade do usuário) + o card de QR Code de `modules/whatsapp-web`. Nenhuma rota, payload, regra de rodízio, RBAC ou lógica de pareamento/WhatsApp mudou — só a apresentação.

- **`Breadcrumbs`** novo (`apps/admin/src/components/breadcrumbs.tsx`, fora do módulo — pensado pra Fase 5 reaproveitar) — renderizado pelo CONTEÚDO da página (topo de `midia-schedule-page.tsx`), não pelo `DashboardLayout`, então não toca o header do shell nem o teste E2E de tema/sidebar. "Painel / Escalações / Mídia" — "Escalações" sem link (não existe rota `/escalacoes` sozinha, só os dois submenus).
- **`lib/schedule-format.ts`** novo — `FUNCTION_LABELS`/`FUNCTION_ICONS`/`initialsOf`/`formatServiceDate`/`groupByServiceDate`/`DateGroup` extraídos de `midia-schedule-table.tsx` (antes privados do arquivo) pra serem reaproveitados pela lista mobile também. Comportamento idêntico, só mudou de arquivo.
- **`components/midia-schedule-mobile-list.tsx`** novo — `MidiaScheduleTable` agora renderiza a `Table` em `hidden md:block` e esta lista em `md:hidden`: um card por `Culto Data`, expansível (estado local `expanded: Set<string>`, colapsado por padrão) que revela pessoa/badges/ações ao tocar. Consome os MESMOS `groups`/`selectedIds`/handlers computados em `MidiaScheduleTable` — não duplica estado, RBAC (`canEdit`) ou seleção em lote. Fecha a lacuna "tabela horizontal ilegível em mobile" apontada em `specs/responsiveness.md`.
- **`components/schedule-summary-cards.tsx`** novo — resumo mensal (3 estatísticas: total de escalações, pessoas distintas, cultos com escala), 100% derivado do `assignments` já buscado pela tela (zero chamada de API extra, zero dado mockado). Sem delta/sparkline — não existe série histórica equivalente à de Financeiro pra este módulo; inventar tendência sem dado real violaria a regra do brief. Usa classes Tailwind literais `border-t-chart-1/2/3` / `bg-chart-*/15` (tokens da Fase 2, reagem ao tema sozinhos) — só renderiza com dado (mesmo critério do gráfico de distribuição).
- **`modules/whatsapp-web/components/whatsapp-pairing-card.tsx`** novo — envolve o MESMO `WhatsAppQrCode` (QR/lógica de pareamento intocados) com estados `loading` (skeleton), `qr_pending` (QR, como antes), `connected` (confirmação compacta) e `auth_failure`/`disconnected` (aviso apontando pro botão "Reconectar" que já existe ao lado do badge — não duplica a ação). Substitui o bloco condicional ad-hoc que só cobria `qr_pending` em `midia-schedule-table.tsx`.
- **`components/schedule-distribution-chart.tsx`** — bug real corrigido: `gridColor`/`tickColor`/tooltip `backgroundColor` ainda usavam hex zinc (`#3F3F46`/`#E4E4E7`/`#A1A1AA`/`#71717A`/`#18181B`) da Fase 1, nunca migrados quando a Fase 2 recalibrou os tokens pra slate — dívida já sinalizada em `specs/charts-and-metrics.md` e fechada agora. Cor da barra trocou de `MODULE_ACCENT_COLOR` (indigo fixo) pra um par light/dark derivado do token `chart-1` (`#2563EB`/`#3B82F6`) — Recharts não herda `.dark`, então o valor por tema é explícito no componente (`useThemeStore`). `MODULE_ACCENT_COLOR` continua em uso no `SectionCardHeader`/`border-top` do card (identidade do módulo, não é elemento SVG do gráfico).
- Hierarquia de ações (botão primário "Adicionar escalação" vs. `TOOLBAR_BUTTON_CLASS` secundário) e badge de status (`WhatsAppWebStatusIndicator`, pastel/soft, nunca sólido) já vinham corretos do polimento 2026-07-13 — não precisaram de mudança nesta fase.

## Bug real corrigido (2026-08-01): "Reconectar" nunca gerava QR Code
Sintoma relatado em produção na tela de Mídia: o badge mostrava "Erro de sessão", clicar
"Reconectar" respondia `202 {"status":"disconnected","qr":null,"lastError":null}` e **nada mais
acontecia** — nenhum QR aparecia, nem naquele momento nem depois.

**A pista decisiva veio do próprio usuário**: em produção, Louvor gerava QR normalmente e Mídia não —
mesmo código, mesma classe `WhatsAppWebClientService`. A diferença é de INFRAESTRUTURA, e está em
`infra/docker-compose.prod.yml`: a pasta de sessão de Mídia é o **ponto de montagem de um volume
Docker** (`whatsapp_web_session`), enquanto a de Louvor caía no default relativo — um diretório comum
na camada gravável do container.

Isso muda tudo no `reconnect()`, que apagava a pasta de sessão inteira:
- **Louvor** (diretório comum): a pasta era removida de fato, o client novo ganhava um **inode novo**,
  e o `SingletonLock` que um eventual Chromium zumbi ainda segurava ficava órfão num diretório já
  removido. Reconectava sempre. ✅
- **Mídia** (ponto de montagem): o diretório **não pode ser removido** — `rm` recursivo apaga o
  conteúdo e falha com `EBUSY` no final. O client novo caía SEMPRE no mesmo inode, onde o Chromium
  zumbi ainda segurava o lock do perfil → o Chromium novo não subia e `initialize()` ficava pendurado
  sem emitir nada. ❌

Causas, corrigidas juntas (as três primeiras no backend, ver
`apps/api/src/modules/whatsapp-web/infrastructure/client/whatsapp-web-client.service.ts`):

0. **Chromium zumbi + pasta que não pode ser recriada** (a causa raiz acima). Duas correções que se
   complementam: `killBrowserProcess()` mata o processo do puppeteer com `SIGKILL` (`destroy()` fecha
   "com educação" e não termina num browser travado), garantindo que o lock do perfil seja liberado; e
   `clearSessionDirectory()` passou a esvaziar o **conteúdo** da pasta em vez de removê-la — funciona
   igual num ponto de montagem e num diretório comum, e nunca esbarra em `EBUSY`.

1. **Reconexões concorrentes.** `reconnect()` não tinha guard de reentrância — dois cliques (ou um
   clique duplo do navegador) criavam DOIS `Client` sobre a MESMA pasta de sessão do `LocalAuth`, os
   dois Chromium disputavam o lock do user-data-dir e nenhum chegava a emitir `qr`. Agora a segunda
   chamada reaproveita a promise em andamento.
2. **Travada silenciosa sem timeout.** `whatsapp-web.js` não tem timeout próprio: quando o Chromium
   (ou a versão do WhatsApp Web) trava, `initialize()` nem resolve nem rejeita e nenhum evento
   (`qr`/`ready`/`auth_failure`) chega — o snapshot ficava congelado em `disconnected` pra sempre.
   Um watchdog (`WHATSAPP_WEB_INIT_TIMEOUT_MS`, default 90s) transforma isso em `auth_failure` com
   motivo acionável. `destroy()`/`logout()` também ganharam timeout, e o `rm()` da pasta de sessão
   ganhou retentativa (lock de arquivo costuma liberar em ms). Quando a causa raiz for
   incompatibilidade de versão do WhatsApp Web, `WHATSAPP_WEB_VERSION_REMOTE_PATH` pina um HTML de
   versão conhecida sem trocar a lib (ausente = comportamento default, nenhuma requisição extra).
3. **A tela mentia durante a espera.** O `202` responde `disconnected` de propósito (o QR só chega
   depois, pelo WS), então `WhatsAppPairingCard` voltava a dizer "use Reconectar para gerar um novo
   QR" no instante seguinte ao clique — parecia que o botão não tinha feito nada. Novo `awaitingQr`
   no store (`markReconnectRequested()` antes da chamada, limpo por qualquer desfecho real) rende um
   estado "Reiniciando a sessão…" com spinner. O card também passou a mostrar o `lastError` real do
   backend no lugar do texto genérico "sessão expirou", que só cobria um dos motivos possíveis.

Tudo isso vale igualmente pro submenu Louvor (store/hook/card espelhados) — a sessão é separada, o
comportamento é o mesmo.

## Louvor — paridade total de envio de WhatsApp (2026-08-01)
`LouvorWhatsAppWebNotifyDialog` deixou de ser a versão reduzida de 2 estágios e virou sibling exato
de `WhatsAppWebNotifyDialog`: seletor de modo (individual / completa p/ número / completa p/ todos /
grupo), formato de anexo (PDF ou `.xlsx`) nos modos de destino único, seleção de grupo via
`useWhatsAppWebLouvorGroups` (`GET /whatsapp-web-louvor/groups` — grupos da sessão de LOUVOR, nunca
a de Mídia) e **progresso ao vivo por pessoa** vindo do WS, com o contador "X de Y processados".
`LouvorWhatsAppNotifyDialog` (Twilio) ganhou os mesmos modos menos "Grupo" — o card nem é renderizado
lá, porque `groups`/`onGroupIdChange` não são passados (a API oficial não manda pra grupo de
terceiros; o backend também rejeita com 400).

Para isso o store de Louvor ganhou `sendProgress`/`startSending`/`finishSending` (mesmo shape do de
Mídia) e o socket passou a repassar `send_progress`/`send_completed` — sempre na MESMA conexão de
status já aberta pela tela, nunca um socket novo.

## `WhatsAppMessageTemplateSelector` — template pronto vs. escrever agora (2026-08-01)
Componente novo compartilhado pelos **quatro** diálogos (Mídia e Louvor × Twilio e canal
alternativo). "Template pronto" mostra uma prévia do texto que o backend vai montar (a saudação real
por hora/gênero é resolvida no envio, então a prévia aparece genérica); "Escrever agora" abre um
`Textarea` cujo conteúdo vai como `customMessage` no payload.

- O anexo **nunca** muda por causa dessa escolha — só o corpo da mensagem.
- Escrevendo à mão não há saudação automática (ver o CLAUDE.md do backend do módulo).
- `isValidTemplateChoice` trava o botão "Continuar" com texto vazio/só espaços, espelhando o
  `.min(1)` pós-`.trim()` do Zod — sem isso o usuário só descobriria a regra num 400, com o fluxo de
  envio já no meio.

## Assinatura de envio: objeto de opções, não posicional (2026-08-01)
`notifyScheduleWhatsAppRequest`/`notifyScheduleWhatsAppWebRequest` (e os equivalentes de Louvor)
passaram a receber `NotifyScheduleWhatsAppOptions` (`api.ts`) em vez de 4-6 parâmetros posicionais.
Com `mode`, `phone`, `attachmentFormat`, `groupId` e `customMessage`, chamadas do tipo
`request(m, y, mode, undefined, undefined, id)` eram fáceis de errar na ordem. Louvor importa o MESMO
tipo de `escalacoes/api.ts` — os dois submenus consomem o mesmo schema Zod no backend, então a forma
do payload é a mesma; nunca redeclarar.

## Cadastro de usuário — perfis de Louvor (2026-08-01)
`CreateUserSheet.ROLE_OPTIONS` só tinha os 4 perfis originais, então era **impossível** cadastrar
alguém de Louvor direto — a única saída era criar com outro perfil e reatribuir o role depois na
tabela da UsersPage (que já listava os perfis de Louvor corretamente). Agora a lista traz também
`content_admin_louvor`, `louvor_back_vocal` e `louvor_instrumental`. Sempre que `userRoleSchema`
ganhar um role novo, ele precisa aparecer **nas duas** telas (`ROLE_OPTIONS` aqui e `ROLE_LABELS`/
`ROLE_ICONS` em `users-page.tsx`).
