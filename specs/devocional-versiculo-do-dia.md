# Spec — Card "Devocional do dia" (Versículo do dia) na mini-widget Nossa Essência

## Status
Planejado — 2026-07-17.

## Objetivo
O card "Mensagens" da mini-widget "Nossa Essência" (`apps/site/src/features/home/essencia-widget.tsx`, `MensagensCard`) já existe e já busca `GET /devotionals/random` — mas como nenhum devocional foi cadastrado ainda, o visitante só vê o empty state genérico "Nenhuma mensagem cadastrada ainda.". Esta spec: (1) renomeia o card para refletir seu propósito real (versículo bíblico do dia, não "mensagem" genérica), (2) troca o empty state por um versículo de exemplo sempre presente (nunca mais um card vazio), (3) busca o texto do versículo de uma API externa em vez de depender só do que foi cadastrado manualmente, com a versão da Bíblia escolhida pelo admin, e (4) adiciona uma expansão em modal 3D para quando o texto for grande demais para o card.

**Mantido sem alteração**: toda a estilização visual do card (`.essencia-card`, `.essencia-icon`, `.essencia-quote`, glow/gradiente, tilt 3D) e a estilização do card de destaque em modal — nenhum detalhe visual dos dois cards do print de referência muda, só copy/comportamento.

## Decisão: API de versículos
Pesquisado nesta sessão: **nenhuma API gratuita e pública oferece a versão NTLH** (Nova Tradução na Linguagem de Hoje é uma tradução licenciada pela Sociedade Bíblica do Brasil — não está disponível em abibliadigital.com.br, bible-api.com, nem no dataset estático wldeh/bible-api). O usuário confirmou aceitar uma versão paga, mas não indicou uma API específica com NTLH disponível — API.Bible (scripture.api.bible) e YouVersion exigem cadastro/aprovação de parceiro por versão licenciada, o que só o usuário pode solicitar (fora do escopo de uma integração de código).

**Decisão adotada**: integrar `abibliadigital.com.br` (gratuita, `GET /verses/{version}/random`, token grátis sem cadastro complexo — `20 req/hora` sem token, ilimitado com token) com as versões que ela de fato suporta: `nvi`, `ra`, `acf`, `kjv`, `bbe`, `rvr`, `apee`. O texto NTLH do exemplo original do usuário ("Deem graças ao Senhor porque ele é bom, e o seu amor dura para sempre. — 1 Crônicas 16:34") fica como **fallback estático** (hardcoded), usado só quando a API externa falhar ou estiver indisponível — nunca buscado ao vivo em NTLH.

**Se o usuário conseguir depois uma chave de API com NTLH** (via parceria própria com API.Bible/YouVersion), a troca é só de adapter (ver "Backend" abaixo) — a arquitetura já isola a escolha de fonte atrás de uma porta.

## Atualização (2026-07-17) — BIBLIAAPI: NTLH ao vivo, de verdade

Pesquisa nova a pedido do usuário ("procure uma API paga que tenha NTLH") encontrou **BIBLIAAPI**
(`bibliaapi.com.br`), API brasileira que lista `NTLH` explicitamente (`"Nova Tradução na Linguagem de
Hoje - 1988"`, endpoint `GET /versions/{version}`) entre 13 versões. Confirmado via o `openapi.yaml`
público do serviço: endpoint `GET /versions/{version}/random` (mesmo formato de versículo aleatório já
usado), autenticação por header `X-API-Key` (ou Bearer), planos `API Free` (R$ 0, 10.000 req/mês —
mais que suficiente dado o cache de 24h) e `API Pro` (R$ 29/mês, 250.000 req/mês) — NTLH não é
exclusiva de nenhum plano pago.

**Decisão do usuário**: manter os dois provedores — NTLH passa a ser buscada ao vivo via BIBLIAAPI,
todas as outras 7 versões continuam em abibliadigital.com.br (nada muda ali).

**Implementação**:
- `packages/shared/schemas/bible-verse.ts` / `apps/api/.../domain/entities/bible-verse.entities.ts`:
  `ntlh` adicionado a `BIBLE_VERSIONS`/`bibleVersionSchema` — deixa de ser só o fallback estático e
  vira uma opção real no Select do admin.
- `infrastructure/providers/bibliaapi.provider.ts` (`BibliaApiProvider`) — novo adapter, mesma porta
  `BibleVerseProviderPort`. Chave via `BIBLIAAPI_TOKEN` (env, cadastro em bibliaapi.com.br —
  **passo manual do usuário, fora do escopo de código**). Sem chave configurada, lança
  `BibleVerseUnavailableError` (cai no fallback estático, nunca quebra o site).
- **Ressalva registrada no código**: o `openapi.yaml` da BIBLIAAPI não documenta o schema de resposta
  do endpoint `/random` (só a descrição, sem `content`/`schema` no 200) — não foi possível confirmar
  os nomes exatos dos campos sem uma chave real para testar. O parsing tenta variações plausíveis
  (`text`/`texto`/`content` pro corpo do versículo; `reference` pronta ou `book`+`chapter`+`verse`
  separados) e falha de forma segura pro fallback se nenhuma bater — `apps/api/CLAUDE.md`/quem for
  configurar a chave real deve validar a resposta ao vivo e ajustar `parseVerseResponse` se necessário.
- `infrastructure/providers/bible-verse-provider.router.ts` (`BibleVerseProviderRouter`) — implementa
  a mesma porta e decide por versão: `ntlh` → `BibliaApiProvider`, qualquer outra →
  `ABibliaDigitalProvider` (inalterado). Único ponto que muda em `composition-root.ts`.
- Admin: `BIBLE_VERSION_OPTIONS` ganhou a entrada NTLH.

**Verificação**: `pnpm typecheck`/`lint`/`test` em todos os 5 pacotes do monorepo — limpo, sem
regressão (api 572/572 testes, +2 desde a rodada anterior: `bible-verse-provider.router.spec.ts`).

## Atualização (2026-07-17, mesma sessão) — testado de ponta a ponta com chave real

Usuário forneceu a chave real da BIBLIAAPI (`BIBLIAAPI_TOKEN`, salva em `apps/api/.env`, nunca
versionada). Testado direto contra `GET /versions/ntlh/random` com a chave real — **a resposta vem
envelopada em `{ data: {...} }`**, formato que o `openapi.yaml` público não documentava:

```json
{"data":{"reference":"Atos dos Apóstolos 4:19","version":"NTLH","book":{"id":44,"name":"Atos dos Apóstolos","abbrev":"atos","testament":"NT"},"chapter":4,"verse":19,"text":"..."}}
```

`bibliaapi.provider.ts` corrigido pra desembrulhar `data.data.{reference,text}` (o parsing genérico
"tenta várias variações de nome de campo" da primeira versão foi substituído por esse shape real,
confirmado — não é mais uma suposição). Testado de ponta a ponta pelo stack completo (subiu a API
localmente, trocou `site_settings.bible_version` pra `ntlh` direto no Postgres, bateu em
`GET /bible-verse/daily` público): resposta real `{"reference":"Levítico 14:24","text":"...","version":"ntlh","isFallback":false}`
— `isFallback: false` confirma que o versículo veio ao vivo da BIBLIAAPI, não do fallback estático.
Revertido pra `nvi` (default) depois do teste.

`pnpm typecheck`/`lint`/`test` (api) continuam limpos depois do ajuste.

## Backend (`apps/api`)

- Novo módulo `apps/api/src/modules/bible-verse/` (clean architecture, sibling de `devotionals`):
  - `domain/services/bible-verse.port.ts` — `BibleVersePort.getRandomVerse(version: string): Promise<{ reference: string; text: string; version: string }>`.
  - `infrastructure/a-biblia-digital.adapter.ts` — implementa a porta chamando `abibliadigital.com.br`, token via `BIBLE_API_TOKEN` (env, opcional — sem token usa o limite de 20/h). Erro de rede/API vira exceção específica (`BibleVerseUnavailableError`), nunca derruba a rota.
  - `application/use-cases/get-daily-verse.use-case.ts` — cacheia o versículo do dia em memória (ou Redis, já usado no projeto para outros fins — ver `apps/api/CLAUDE.md`) por 24h por versão, para não bater na API externa a cada visitante; na falha, devolve o fallback estático (`{ reference: '1 Crônicas 16:34', text: 'Deem graças ao Senhor porque ele é bom, e o seu amor dura para sempre.', version: 'NTLH', isFallback: true }`).
- Rota pública nova `GET /bible-verse/daily?version=nvi` — mesmo padrão sem auth de `/content/freshness`/`/posts`. `version` vem de uma config global (ver abaixo), o query param é só para teste manual.
- Config de versão escolhida pelo admin: nova coluna/config simples — reaproveitar o padrão de config única já usado no projeto (verificar se existe uma tabela `AppSettings`/`SiteConfig`; se não existir, criar uma tabela mínima `site_settings` com uma única linha, `bibleVersion` default `'nvi'`) — **não** acoplar isso à entidade `Devotional` (é uma config de módulo, não um campo de devocional individual, mesmo racional já usado para "capacidade por pessoa" em Escalações).
- Endpoints: `GET /admin/settings/bible-version` e `PATCH /admin/settings/bible-version` (RBAC `content_admin`/`super_admin`, mesmo tier de quem já edita conteúdo do site).
- Schema Zod novo: `packages/shared/schemas/bible-verse.ts` (`dailyVerseResponseSchema`, `bibleVersionSchema` como enum das 7 versões suportadas).

## Frontend — Admin (`apps/admin`)
- Novo Select "Versão da Bíblia" na tela de conteúdo (`apps/admin/src/modules/content`, próximo à seção "Devocionais" já existente) — lista as 7 versões suportadas com nome por extenso (ex. "NVI — Nova Versão Internacional"), salva via `PATCH /admin/settings/bible-version`. Sem essa escolha feita ainda, default é `nvi`.

## Frontend — Site (`apps/site`)
- `MensagensCard` (renomear para `VersiculoDoDiaCard` no código, mantendo o wrapper `EssenciaCard`) busca `GET /bible-verse/daily` em vez de (ou além de) `GET /devotionals/random` — se existir um devocional cadastrado manualmente (`isActive: true`), ele tem prioridade (o admin pode querer substituir o versículo do dia por uma mensagem própria); sem devocional cadastrado, cai no versículo da API externa.
- Título do card: "Mensagens" → **"Devocional do dia"**.
- Eyebrow do card (hoje "Nossa essência", herdado do `EssenciaCard` genérico): **só para este card**, vira **"Versículo do dia"** — os outros 3 cards da grade continuam com "Nossa essência" (`EssenciaCard` ganha uma prop `eyebrowOverride` opcional).
- Texto antes vazio ("Nenhuma mensagem cadastrada ainda.") nunca mais aparece sozinho — sempre há um versículo (API, devocional manual, ou fallback estático), então o `status === 'empty'` branch é removido; resta só `loading` (skeleton) e `success`.
- **Expansão em modal 3D quando o texto é grande**: se `verseText.length` passar de um limiar (ex. 180 caracteres), o card mostra o texto truncado (`line-clamp`) com uma indicação visual de "clique para expandir". Ao clicar, abre um modal (reaproveitando `Dialog`/`DialogContent` do ui-kit, mesmo padrão do `GaleriaDoEventoCard`) com:
  - Fundo desfocado (`backdrop-blur`, igual ao overlay padrão do `Dialog` do ui-kit — não inventar um novo).
  - O card em si (mesma estilização visual exata de `.essencia-card`/`.essencia-quote`, sem alterar nenhum detalhe) cresce/expande para o centro da tela com uma transição de escala+profundidade via CSS (`transform: scale()` + `perspective`/`rotateX` sutil, seguindo a mesma técnica de `useTiltCard` e a restrição do projeto de **não usar Framer Motion** — só CSS transform + `useReducedMotion` como gate), mostrando o texto completo sem truncar.
  - Fecha ao clicar fora ou no X, devolvendo ao estado normal do card na grade.

## Atualização (2026-07-17, mesma sessão) — cache local no site pra economizar chamadas pagas

`GET /bible-verse/daily` é pago e limitado por mês na origem (BIBLIAAPI) — o
backend já cacheia por 24h (Redis, `GetDailyVerseUseCase`), mas o site ainda
rechamava a rota a cada recarregamento do visitante. Adicionado
`apps/site/src/lib/daily-verse-cache.ts`: a primeira resposta de sucesso do
dia (real ou fallback) fica em `localStorage` (`imw-daily-verse-cache`,
chaveado pela data local do dispositivo) e é reaproveitada em
recarregamentos subsequentes sem nova chamada à rota, até a data mudar — só
então o processo se repete. Só se aplica ao caminho automático (sem
devocional cadastrado); a checagem de `Devotional` manual continua sempre
ao vivo (não é paga/limitada).

## Fora de escopo
- Cadastro de múltiplos devocionais "do dia" com rotação por data — o `GET /devotionals/random` já existente resolve isso quando o admin cadastra conteúdo; esta spec só cobre o caminho automático via API quando não há devocional cadastrado.
- Conseguir efetivamente uma chave de API com NTLH — depende de ação do usuário fora do código (cadastro em API.Bible/YouVersion como parceiro).
- Tradução dos textos vindos da API (todas as 7 versões suportadas já são em português ou inglês conforme a versão escolhida pelo admin — RVR é espanhol, mantido na lista por já vir da API, mas o Select deixa claro o idioma de cada versão).

## Critérios de aceite
- [ ] Card mostra "Devocional do dia" como título e "Versículo do dia" como eyebrow (não "Nossa essência").
- [ ] Sem devocional cadastrado: card mostra um versículo real vindo de `GET /bible-verse/daily`, nunca o texto genérico de vazio.
- [ ] Falha da API externa: card mostra o fallback estático (1 Crônicas 16:34, NTLH) sem erro visível ao visitante.
- [ ] Admin consegue trocar a versão da Bíblia numa tela de configuração e o próximo versículo buscado reflete a nova versão.
- [ ] Versículo cadastrado manualmente como `Devotional` ativo tem prioridade sobre o da API.
- [ ] Versículo longo (>180 caracteres) trunca no card e expande em modal 3D com fundo desfocado ao clicar, sem alterar a estilização visual de nenhum dos dois cards.
- [ ] Nenhuma dependência de Framer Motion introduzida.
- [x] Sem devocional cadastrado, `GET /bible-verse/daily` é chamado no máximo uma vez por dia por visitante — recarregamentos subsequentes no mesmo dia reaproveitam o cache local, sem nova chamada à rota paga.
