# Spec — Escalações: Louvor (rodízio automático, papéis, WhatsApp próprio)

## Status
Planejado — 2026-07-17. Substitui o placeholder atual (`louvor-placeholder-page.tsx`, "em breve") mencionado em `specs/escalacoes-midia-rodizio.md`.

## Objetivo
Dar ao Louvor (equipe de vocal/instrumental/ministração) o mesmo nível de funcionalidade que Mídia já tem — geração automática por rodízio, lançamento manual, importação/exportação de planilha, notificação por WhatsApp (canal próprio, sessão própria) — reaproveitando a arquitetura e os utilitários puros já validados em `apps/api/src/modules/escalacoes` (`domain/services/seeded-random.ts`, o padrão de "critério de escolha: quem serviu há mais tempo primeiro + sorteio determinístico em empate", os erros de domínio, o padrão de use-cases/CRUD, e o desenho do canal WhatsApp-web.js alternativo em `apps/api/src/modules/whatsapp-web`), com as diferenças de negócio descritas abaixo.

## Decisões confirmadas com o usuário (2026-07-17)
1. **Modelo de rodada é diferente do de Mídia**: Mídia acopla sexta+domingo (mesma pessoa nas duas datas). Louvor usa **datas independentes** — sexta e domingo (e sábado excepcional) de uma mesma semana podem ter pessoas diferentes por função. Isso é uma condição necessária para a exclusão por data específica pedida (ex.: alguém que não serve aos domingos, mas serve nas sextas).
2. **"Ministrante" é uma marcação combinável**, não um role de login separado — qualquer pessoa (vocal, back vocal ou instrumental) pode acumular a marcação "é ministrante".
3. **Instrumento é multi-seleção** — uma pessoa instrumental pode tocar mais de um instrumento.
4. **Gestão do Louvor é isolada da de Mídia**: novo role gestor `content_admin_louvor`, com escrita só no módulo Louvor — **não** tem acesso a Mídia/posts/carousel (domínio de `content_admin`), e o `content_admin` existente **não** ganha acesso de escrita a Louvor. `super_admin` continua sendo o superset de tudo, sem mudança.
5. **QR/sessão do WhatsApp-web.js do Louvor é totalmente separada da de Mídia** — números/pessoas diferentes, nunca compartilham sessão nem client.

## RBAC — roles novos
| Role | Escopo | Análogo a |
|---|---|---|
| `content_admin_louvor` | Escrita completa no módulo Louvor (gerar/editar/excluir/importar/exportar/notificar). Sem acesso a Mídia, posts, carousel, financeiro. | Um `content_admin` "espelho", mas escopado só a Louvor. |
| `louvor_vocal` | Autovisualização da própria escala de Louvor (leitura + download), sem escrita. | `user_music` hoje. |
| `louvor_back_vocal` | Idem `louvor_vocal`. | `user_music`. |
| `louvor_instrumental` | Idem, mais o(s) instrumento(s) associados ao próprio cadastro (multi-select, ver capacidade abaixo). | `user_music`. |

`super_admin` continua com acesso total, incluindo Louvor. `content_admin` (Mídia) e os roles de Louvor acima **não** se sobrepõem — cada um só enxerga seu próprio submenu de Escalações.

Roles são um union TS/Zod (`packages/shared/schemas/user.ts`), não um enum de Postgres (coluna já é `varchar(30)`) — adicionar os 4 roles acima é edição aditiva nos dois lados (`packages/shared/schemas/user.ts` e `apps/api/src/modules/auth/domain/entities/auth.entities.ts`), sem migration. Reforçar nos dois lados (front `RoleGuard` + back `requireRole`), nunca só no front — regra de sempre do projeto.

## Capacidade por pessoa (`LouvorPersonCapability`)
Nova tabela `louvor_person_capability` (paralela a `schedule_person_capability` de Mídia, não reaproveitada — funções e forma dos dados são diferentes):
- `userId` (único), `functions: ('vocal' | 'back_vocal' | 'instrumental')[]` (uma pessoa pode acumular mais de uma função-base, ex. vocal e instrumental),
- `instruments: ('bateria' | 'guitarra' | 'contra_baixo' | 'teclado' | 'violao' | 'violao_aux')[]` (só relevante se `instrumental` estiver em `functions`; multi-seleção),
- `isMinistrante: boolean` (default `false`) — a marcação combinável.
- `ministranteFirstSundayOfMonth: boolean` (default `false`) — só tem efeito se `isMinistrante`; ver seção própria abaixo.

Perguntada/confirmada no mesmo passo de confirmação antes de cada geração (mesmo padrão de Mídia) — upsert antes de rodar o algoritmo, nunca retroage sobre meses já gerados.

## Regra de negócio do rodízio — datas independentes

Reaproveita do módulo de Mídia: `domain/services/seeded-random.ts` (PRNG seedado determinístico) e o critério de escolha "quem serviu há mais tempo primeiro, empate por sorteio seedado" (mesma fórmula, mesmo racional de `gerar-escala-mensal.ts`, regra 5). **Não** reaproveita o conceito de "rodada" (par sexta+domingo com mesma pessoa) — para Louvor, cada data de culto do mês (sexta, domingo, sábado excepcional) é escalada **independentemente**, por função (`vocal`, `back_vocal`, cada instrumento como uma "posição" própria dentro de `instrumental`, e `ministrante` como uma posição adicional quando aplicável).

Novo domain rule puro: `apps/api/src/modules/escalacoes/domain/rules/gerar-escala-louvor.ts` (sibling de `gerar-escala-mensal.ts`, não uma modificação dele — os dois compartilham só os utilitários de `seeded-random.ts` e o padrão de erro/pool vazio, não a lógica de agrupamento):

1. **Pool por função-instância**: `vocal`, `back_vocal`, cada instrumento presente no pool naquele mês, e `ministrante` (se houver ao menos 1 pessoa marcada) são cada um um "slot" resolvido independentemente por data.
2. **Anti-repetição**: ninguém repete a mesma função-instância na data de culto seguinte quando há alternativa (mesmo racional da regra 4 de Mídia, aplicado por data em vez de por rodada).
3. **Critério de escolha**: quem serviu há mais tempo primeiro (qualquer função), empate por sorteio seedado (seed = mês+ano+função+data) — idêntico ao racional de Mídia.
4. **Exclusão de geração automática por pessoa+data específica** (novo, não existe em Mídia): lista opcional `dateExclusions: { userId, date }[]` — a pessoa nunca é candidata a nenhuma função-instância naquela data exata de culto (não afeta outras datas). Pool vazio para uma função-instância numa data específica por causa de uma exclusão bloqueia só aquela data/função com aviso explícito (não a geração inteira) — mesmo espírito não-negociável de "pool vazio bloqueia com mensagem clara" de Mídia, mas escopado à data, não ao mês inteiro.
5. **Ministrante — "primeiro culto de domingo do mês"**: no passo de confirmação, para cada pessoa com `isMinistrante: true`, o editor pode marcar "gerar esta pessoa como ministrante do primeiro culto de domingo do mês" — um pin explícito por geração (paralelo ao `FixedPairing` de Mídia, mas para uma função-instância/data específica em vez de uma dupla). Sem pin nenhum marcado, a posição de ministrante do primeiro domingo (e de todas as outras datas) é decidida pelo rodízio normal entre quem tem `isMinistrante: true`. No máximo uma pessoa pode ser pinada para essa data/função (validação `400` se duas pessoas forem marcadas para o mesmo pin).
6. **Geração nunca sobrescreve** (mesmo `409`/`overwrite` de Mídia, por conjunto de linhas do mês).

## Import/Export, WhatsApp, UI — replicados 1:1 do padrão de Mídia
- **Importação/exportação `.xlsx`**: mesmo padrão de `excel-schedule-assignment.parser.ts`/`schedule-workbook-writer.ts`, adaptado às colunas de Louvor (`Culto Data`, `Nome`, `Função`, `Instrumento` quando aplicável, `Ministrante` sim/não).
- **WhatsApp**: reaproveita a mesma porta `WhatsAppSenderPort` e o mesmo padrão de `NotifyScheduleWhatsAppUseCase` (mensagem por pessoa) — mas o canal WhatsApp-web.js do Louvor roda como uma **segunda instância/sessão independente** do `WhatsAppWebClientService` (novo `WHATSAPP_WEB_LOUVOR_SESSION_DIR`, client próprio, QR próprio, WS de status próprio `/whatsapp-web-louvor/status/ws`) — nunca compartilha sessão, client Puppeteer, nem volume Docker com a sessão de Mídia (`WHATSAPP_WEB_SESSION_DIR`). Cada uma pode estar conectada/desconectada/QR-pendente de forma totalmente independente.
- **UI**: nova página `louvor-schedule-page.tsx` (`apps/admin/src/modules/escalacoes`, substitui o placeholder) espelhando `midia-schedule-page.tsx` — tabela agrupada por data, gráfico de distribuição por pessoa/função, `Sheet` de geração com os blocos já existentes (capacidade, pareamento inicial, exclusões de pareamento, sábados excepcionais) **mais** um bloco novo "Exclusão de Geração Automática — Culto do Mês": lista repetível de `{ data (calendário, exibindo Data e dia da semana em formato BRL, ex. "05/07/2026 — domingo"), pessoa }`, e o bloco de pin de ministrante do primeiro domingo.
- **RBAC das rotas**: leitura = `content_admin_louvor`, `super_admin`, `louvor_vocal`, `louvor_back_vocal`, `louvor_instrumental`; escrita = `content_admin_louvor`, `super_admin` (nunca `content_admin`).

## Fora de escopo
- Qualquer alteração de comportamento do módulo de Mídia existente (`gerar-escala-mensal.ts`, rotas, RBAC, canal WhatsApp de Mídia) — Louvor é aditivo, não modifica nada do que já existe.
- Notificação automática de escala (fora de escopo também em Mídia).
- Migração de dados entre os dois módulos.

## Critérios de aceite
- [x] `content_admin_louvor` consegue gerar/editar/importar/exportar/notificar Louvor; recebe `403` em qualquer rota de Mídia/posts/financeiro.
- [x] `content_admin` (Mídia) recebe `403` em qualquer rota de escrita de Louvor.
- [x] `louvor_vocal`/`louvor_back_vocal`/`louvor_instrumental` só veem sua própria escala (leitura+download), `403` em escrita.
- [x] Sexta e domingo da mesma semana podem ter pessoas diferentes por função.
- [x] Exclusão de pessoa+data específica impede a pessoa de aparecer em qualquer função naquela data exata, sem afetar outras datas.
- [x] Pin de ministrante do primeiro domingo do mês é respeitado quando informado; sem pin, decide o rodízio normal entre os marcados `isMinistrante`.
- [x] Pessoa instrumental pode ter mais de um instrumento marcado.
- [x] QR/sessão do WhatsApp-web.js do Louvor é independente da de Mídia — desconectar/reconectar uma não afeta a outra.
- [x] `pnpm typecheck`, `pnpm lint` e a suite de testes do pacote `apps/api`/`apps/admin` passam sem regressão em Mídia.

## Validação (2026-07-17 — superfície visual do admin)

Continuação de uma rodada interrompida (limite de sessão do agente anterior):
backend completo (`gerar-escala-louvor.ts`, migration, use-cases, rotas,
sessão WhatsApp-web.js independente) e boa parte da camada de dados do front
(`louvor-types.ts`, `louvor-api.ts`, `louvor-store.ts`,
`use-louvor-schedule-assignments.ts`, `use-eligible-louvor-users.ts`,
`louvor-colors.ts`, `louvor-schedule-format.ts`,
`louvor-schedule-assignment-form-sheet.tsx`, o módulo
`modules/whatsapp-web-louvor/*`) já existiam e estavam verificados. Esta
rodada construiu só a superfície visual que faltava, espelhando 1:1 a
linguagem visual de Mídia:

**Construído:**
- `louvor-schedule-page.tsx` (`/escalacoes/louvor`) — substitui
  `louvor-placeholder-page.tsx` (deletado).
- `components/louvor-schedule-table.tsx` + `louvor-schedule-mobile-list.tsx`
  — tabela agrupada por `Culto Data`, célula "Escalação" empilha
  pessoa/posição (com cor por família — vocal/back vocal/instrumental/
  ministrante, ver `louvorSlotAccentColor`)/badge de origem; `canEdit`
  calculado de `content_admin_louvor`/`super_admin` (nunca `content_admin`
  nem os 3 roles de autovisualização).
- `components/generate-louvor-schedule-sheet.tsx` — capacidade por pessoa
  (checkboxes de `functions`/`instruments`/`isMinistrante`/
  `ministranteFirstSundayOfMonth`, multi-seleção real, não um `Select` único
  como Mídia), sábados excepcionais, bloco NOVO "Exclusão de Geração
  Automática — Culto do Mês" (lista repetível `{ data, pessoa }`, exibindo
  data+dia da semana via `formatServiceDateWithWeekday`), bloco NOVO de pin
  de ministrante do 1º domingo (Select filtrado a quem tem `isMinistrante`
  marcado na edição local corrente), checkbox "Sobrescrever". Sem
  pareamento inicial nem "gerar a partir de hoje" — não fazem parte do
  contrato de Louvor (datas independentes).
- `components/louvor-schedule-distribution-chart.tsx` (acento âmbar,
  `chart-4`, diferente do azul `chart-1` de Mídia) e
  `components/louvor-schedule-summary-cards.tsx` (3 estatísticas, mesmo
  padrão de Mídia).
- `modules/whatsapp-web-louvor/components/whatsapp-web-louvor-pairing-card.tsx`
  e `whatsapp-web-louvor-status-indicator.tsx` — mesmos 4 estados de Mídia
  (skeleton/QR/conectado/erro), sem a variante `'sending'` (envio de Louvor
  é síncrono). Reaproveita `WhatsAppQrCode` de Mídia diretamente (componente
  100% apresentacional, sem estado/endpoint próprio) — não duplica o
  renderizador de QR, mas a sessão/hook/store continuam 100% independentes.
- `components/louvor-whatsapp-notify-dialog.tsx` (Twilio) e
  `louvor-whatsapp-web-notify-dialog.tsx` (canal alternativo) — escopo
  reduzido a propósito (só 2 estágios: confirmação → resultado por pessoa),
  sem seletor de modo nem progresso em tempo real, batendo com o hook
  100% síncrono já existente (`notifyWhatsApp`/`notifyWhatsAppWeb` devolvem
  o array de resultado direto, sem `sendId`).
- `router.tsx`: `LouvorSchedulePage` real no lugar do placeholder; `allow`
  de `/escalacoes/louvor` trocado para os 4 roles de Louvor +
  `super_admin`. Rota `/escalacoes/midia` intocada.
- **Achado durante a integração, corrigido nesta rodada**: o `RoleGuard` de
  nível de rota que envolve o `DashboardLayout` inteiro (`router.tsx`) só
  listava `content_admin`/`financial_manager`/`super_admin`/`user_music` —
  sem adicionar os 4 roles de Louvor ali, ninguém com esses roles conseguiria
  sequer entrar no shell do admin, mesmo com o `RoleGuard` aninhado de
  `/escalacoes/louvor` já correto. Corrigido adicionando os 4 roles a esse
  guard externo também.
- **Achado relacionado, também corrigido**: `pages/dashboard-home-page.tsx`
  (atalhos da Home "/") tinha um único `canSeeEscalacoes` apontando sempre
  para `/escalacoes/midia` — Louvor logava e não via nenhum atalho de
  Escalações na Home. Dividido em `canSeeMidia`/`canSeeLouvor` (mesma
  condição de `sidebar-nav.tsx`), com dois cards de atalho separados
  ("Escalações — Mídia" azul-indigo / "Escalações — Louvor" âmbar);
  `super_admin` continua vendo os dois.

**Fora desta rodada (não bloqueante):** verificação visual real no
navegador (Edge headed) não foi executada — o ambiente desta sessão não
tinha uma ferramenta de automação de browser disponível para o agente,
só os dois dev servers já ativos (`apps/admin` em `:5174`, confirmado via
`curl` respondendo `200`). Recomenda-se uma passada visual manual antes de
considerar a Fase 100% fechada, mas typecheck/lint/test cobrem toda a
lógica nova.

**Verificação (2026-07-17):**
- `pnpm --filter admin typecheck` — limpo.
- `pnpm --filter admin lint` — limpo (após `--fix` automático de
  ordenação de import/prettier + 3 correções manuais de
  `react/no-unescaped-entities`).
- `pnpm --filter admin test` — 28 arquivos, 173 testes, sem regressão.
- `pnpm --filter api typecheck` / `lint` — limpos (nenhuma mudança de
  backend nesta rodada).
- `pnpm --filter api test` — 80 arquivos, 570 testes, sem regressão,
  incluindo `gerar-escala-louvor.spec.ts`, `build-louvor-whatsapp-message.spec.ts`,
  `louvor-escalacoes.routes.spec.ts` (21 testes) e
  `escalacoes.routes.spec.ts` (39 testes, Mídia intocada).

## Validação (2026-07-17, sessão seguinte) — teste real ponta a ponta contra API/Postgres locais

Diferente da rodada anterior (só typecheck/lint/test com fakes em memória),
esta rodada exerceu o fluxo de verdade contra a API e o Postgres locais já
rodando (`:3000`), sem mockar nada:

- Adicionado ao seed de desenvolvimento (`apps/api/src/database/seeds/seed.ts`,
  nunca roda em produção) um `content_admin_louvor` e 6 usuários de linha de
  frente (2 `louvor_vocal`, 2 `louvor_back_vocal`, 2 `louvor_instrumental`)
  — sem isso `listActiveLouvorMembers()` devolve pool vazio e a geração
  falha com `EmptyRotationPoolError`; nenhum usuário real tinha sido
  atribuído aos roles novos até então.
- Login real como `content_admin_louvor`, `POST .../generate` real pra
  agosto/2026 com capacidades (incluindo 1 `isMinistrante`), 1 exclusão de
  pessoa+data e o pin do ministrante do 1º domingo: **54 assignments
  gerados, 0 warnings**, exclusão respeitada (pessoa excluída não aparece
  na data, função foi pra outra pessoa elegível) e ministrante aplicado
  corretamente no 1º domingo do mês (02/08/2026).
- `GET .../export` real: `.xlsx` válido gerado (confirmado
  `Microsoft Excel 2007+` via `file`).
- **Bug real encontrado e corrigido nesta rodada**: reimportar o próprio
  arquivo recém-exportado (`POST .../import`) fazia toda linha de posição
  instrumental (24 das 54 linhas) falhar com `"Funcao ... nao
  reconhecida"` — o writer embutia o instrumento na coluna "Funcao" (label
  combinado `"Instrumental (Bateria)"`) mas o parser só reconhece
  `"Instrumental"` sozinho ali, esperando o instrumento numa 4ª coluna
  separada. Um segundo bug irmão apareceu ao corrigir o primeiro: o label
  do instrumento "Violão (Auxiliar)" (com parênteses) não batia com
  nenhuma chave do parser. Ver `apps/api/src/modules/escalacoes/CLAUDE.md`,
  seção "Louvor", para o detalhe completo do fix + o teste de regressão
  novo (`louvor-schedule-workbook-writer.spec.ts`, roundtrip real
  escrever→ler cobrindo os 6 instrumentos). Reverificado ao vivo depois do
  fix: limpar o mês + reimportar o mesmo arquivo → 0 erros de parsing
  (só os esperados de "já existe" quando o mês não estava vazio).
- Dados de teste (as 54 linhas de agosto/2026) removidos ao final via
  `DELETE` real por id — não ficou nenhuma escala fake no calendário.
  Os 7 usuários de seed permanecem (reutilizáveis pra próxima sessão de
  teste manual).
- `pnpm test`/`typecheck`/`lint` na raiz — 573/573 testes, 5 pacotes
  limpos, sem regressão.

**Ainda não verificado nesta rodada** (fora do alcance de automação):
pareamento real do WhatsApp-web.js do Louvor via QR code (exige celular
físico escaneando), e a superfície visual do admin em navegador (Playwright
E2E ainda não existe pra Louvor — só Mídia tem suíte E2E hoje).
