# Spec: Segundo canal de notificação de escala por WhatsApp (whatsapp-web.js)

## Objetivo
Adicionar `whatsapp-web.js` como um **segundo canal, independente do Twilio**, para o mesmo
disparo já existente — notificação da escala de Mídia do mês (PDF + mensagem por pessoa),
ver `specs/escalacoes-whatsapp-notificacao.md`. Os dois canais coexistem; nenhum arquivo do
Twilio é alterado.

## Decisão revista: por que reabrir uma opção já rejeitada
`specs/escalacoes-whatsapp-notificacao.md` ("Decisão: por que Twilio") e a skill
`whatsapp-schedule-notification` já haviam rejeitado explicitamente uma lib não-oficial
(Baileys/QR code) — risco de violar os termos de uso do WhatsApp, risco de banimento do número,
sessão instável — com a ressalva "nunca introduzir essa opção sem decisão explícita nova do
usuário". Essa decisão nova foi dada em 2026-07-11: o usuário aceita o risco de ToS/banimento e
a fragilidade de uma lib não-oficial (quebra com mudanças no protocolo do WhatsApp Web,
depende de Chromium/Puppeteer rodando dentro do container) para ter um canal de contingência
que não depende do Twilio, mantendo o Twilio como canal principal inalterado.

**Risco que fica registrado, não mitigado**: o número que escanear o QR pode ser banido pelo
WhatsApp a qualquer momento por automação — não há SLA nem suporte oficial. Se isso acontecer,
o canal para de funcionar até um novo pareamento com outro número; o Twilio continua operando
normalmente porque é um bounded context totalmente separado.

## Escopo

### Backend — novo módulo `apps/api/src/modules/whatsapp-web/` (bounded context próprio)
Não é um submódulo de `escalacoes` nem de `shared-kernel/infrastructure` do Twilio — só reaproveita
a porta `WhatsAppSenderPort` já existente em `shared-kernel/services` (capacidade técnica genérica,
já desenhada para ter mais de uma implementação).

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| infrastructure | `infrastructure/client/whatsapp-web-client.service.ts` | Singleton do `Client` do `whatsapp-web.js` com `LocalAuth({ dataPath })`. `dataPath` vem de `WHATSAPP_WEB_SESSION_DIR` (env), montado num volume Docker dedicado (`whatsapp_web_session`, nunca o mesmo volume do `financeiro_uploads`). `EventEmitter` interno reexpõe `qr`, `ready`, `disconnected`, `message_ack`, `auth_failure` do client. |
| infrastructure | `infrastructure/whatsapp-web-sender.adapter.ts` | `WhatsAppWebJsAdapter implements WhatsAppSenderPort` — delega `sendMessage` ao singleton acima. Se o client não estiver `ready`, rejeita com erro claro (mesmo contrato de erro isolado por pessoa que o `NotifyScheduleWhatsAppUseCase` já trata). |
| presentation | `presentation/websocket/whatsapp-web-status.socket.ts` | Rota `/whatsapp-web/status/ws`. Segue o **mesmo padrão de auth** de `modules/financeiro/infrastructure/queue/import-queue-events.ts` / `financeiro/imports/ws`: token só na PRIMEIRA MENSAGEM depois do `open` (nunca query string), validado com o mesmo `TokenService` das rotas REST. Broadcast simples (não é por `jobId` — só existe uma sessão WhatsApp-Web por vez) para todos os sockets inscritos: `WhatsAppWebStatusBroadcaster` (mais simples que `WebSocketJobRegistry`, que é por-job; aqui não há chave de job). |
| presentation | `presentation/routes/whatsapp-web.routes.ts` | Registra o WS acima + `GET /whatsapp-web/status` (REST, estado atual síncrono — necessário pro front ter o skeleton inicial antes do WS conectar, mesmo padrão de "estado inicial + WS pra atualização" que o import de planilha não precisa porque começa sempre em `idle`). RBAC: `content_admin`/`super_admin` (mesmo tier de escrita de `escalacoes`, quem vê a tela que aciona isso). |

### Disparo do envio — reaproveita o use case do domínio, não duplica
`NotifyScheduleWhatsAppUseCase` (`modules/escalacoes/application/use-cases/`) já recebe
`whatsAppSender: WhatsAppSenderPort` por injeção — é channel-agnostic por desenho (não conhece
Twilio, só a porta). Em vez de duplicar a lógica de agrupar por pessoa + gerar PDF + montar
mensagem num novo use case dentro do módulo novo (isso violaria a regra do `apps/api/CLAUDE.md`
de que a composição da mensagem é responsabilidade do módulo dono, `escalacoes`, não do canal),
o `composition-root.ts` instancia essa **mesma classe** uma segunda vez, trocando só o sender:

```ts
const notifyViaTwilio = new NotifyScheduleWhatsAppUseCase(..., whatsAppSender) // já existe
const notifyViaWhatsAppWeb = new NotifyScheduleWhatsAppUseCase(..., whatsAppWebJsAdapter) // novo
```

Isso NÃO modifica `notify-schedule-whatsapp.use-case.ts` (0 linhas alteradas nesse arquivo) nem
o `TwilioWhatsAppAdapter`. O que muda em arquivos hoje "do Twilio":
- `composition-root.ts` — ganha novas linhas de wiring (não remove/altera as existentes do Twilio).
- `escalacoes.routes.ts` — ganha uma rota nova `POST .../notify-whatsapp-web` (não altera a rota
  `.../notify-whatsapp` existente).
- `schedule-assignment.controller.ts` — ganha um método novo (não altera o existente).

Nenhum desses é um "arquivo do Twilio" propriamente (são do módulo `escalacoes`/composition root,
que já hospedava a integração original) — mas como envolvem tocar arquivos vizinhos ao Twilio,
fica registrado aqui explicitamente para você confirmar que esse grau de proximidade é aceitável
antes de qualquer código ser escrito.

### Docker / infra
- Novo volume nomeado `whatsapp_web_session` em `infra/docker-compose.prod.yml` (produção) e no
  `docker-compose.yml` de dev, montado em `WHATSAPP_WEB_SESSION_DIR` dentro do container da API —
  sessão do `LocalAuth` sobrevive a restart/redeploy, mesmo padrão do `financeiro_uploads`.
- Imagem da API precisa de dependências de sistema para o Chromium do Puppeteer (o `whatsapp-web.js`
  baixa/usa um Chromium headless) — isso é mudança no `Dockerfile` da API, não só no compose.
  Aumenta o tamanho da imagem publicada de forma considerável.
- `infra-specialist` é quem deve tocar `infra/docker-compose.prod.yml`, `docker-compose.yml` da raiz
  e o `Dockerfile` da API (regra do `infra/CLAUDE.md`: "toda mudança em infra/ passa pelo
  infra-specialist").

### Frontend — novo módulo `apps/admin/src/modules/whatsapp-web/` (sibling de `escalacoes`)
| Arquivo | Responsabilidade |
|---|---|
| `store/whatsapp-web-connection.store.ts` | Zustand — `status: 'connected' \| 'disconnected' \| 'qr_pending' \| 'sending' \| 'error'`, `qrCode: string \| null`, `lastError: string \| null`. Estado de UI local, não é fila multi-item (por isso Zustand, não Redux — ver regra dos 3 tipos de estado do `apps/admin/CLAUDE.md`). |
| `lib/whatsapp-web-socket.ts` | Espelha `modules/financeiro/lib/import-socket.ts`: token na primeira mensagem após `open`, `onclose`/`onerror` via propriedade (não `addEventListener`) para poder desligar de propósito no `close()`, sem reconexão automática. |
| `hooks/use-whatsapp-web-status.ts` | `useWhatsAppWebStatus()` — abre o socket ao montar (só quando a tela relevante está visível, não global no shell), busca `GET /whatsapp-web/status` primeiro pro estado inicial (skeleton), dispatcha pro store Zustand conforme eventos chegam. |
| `components/whatsapp-qr-code.tsx` | Renderiza o QR (string) recebido em `qr_pending` — usa alguma lib de QR já leve (ex. `qrcode.react`, precisa virar nova dependência de `apps/admin`) ou renderiza a imagem base64 se o `whatsapp-web.js` já entregar em formato de imagem. |
| `components/whatsapp-web-status-indicator.tsx` | Badge de status no dashboard admin — cores via tokens semânticos (`text-success`/`text-warning`/`text-danger`, nunca hex fixo, ver design system do projeto). |

### Integração com a tela de Mídia (`apps/admin/src/modules/escalacoes`)
Botão novo "Enviar por WhatsApp (canal alternativo)" ao lado do botão Twilio existente
("Enviar por WhatsApp"), mesma confirmação prévia (quem recebe/quem é pulado) — chama
`notify-whatsapp-web` em vez de `notify-whatsapp`. Só habilitado quando `status === 'connected'`;
caso contrário mostra o indicador de status + QR inline. Esse arquivo é escopo do
`escalacoes-specialist` (regra do `apps/admin/CLAUDE.md`/agente).

## Regras não-negociáveis
- Nenhum arquivo hoje pertencente à integração Twilio é modificado: `twilio-whatsapp.adapter.ts`,
  `whatsapp-sender.port.ts` (a interface é só consumida, não alterada — o shape
  `{ to, body, mediaUrl }` já serve para os dois canais), `notify-schedule-whatsapp.use-case.ts`,
  `build-whatsapp-message.ts`, os testes desses arquivos, e a rota/UI existentes do botão Twilio.
- Boot da API sem `whatsapp-web.js` inicializado (sessão nunca pareada ainda) não pode derrubar a
  API inteira — mesmo princípio do `UnconfiguredWhatsAppSenderAdapter` do Twilio: o client sobe em
  background, WS/rota reportam `disconnected`/`qr_pending`, e envio antes de `ready` vira erro
  isolado por pessoa, nunca uma exceção não tratada.
- Token do WS de status **nunca na URL/query string** — só na primeira mensagem, mesma regra da
  skill `websocket-progress-pattern`.
- Credenciais/paths (`WHATSAPP_WEB_SESSION_DIR`) só via variável de ambiente.
- Sem sobrepor o botão/indicador visual do Twilio — os dois convivem lado a lado na tela de Mídia.

## Fora de escopo
- Migrar o envio de escala para usar só whatsapp-web.js — o Twilio continua sendo o canal
  recomendado/principal; este é um canal adicional/contingência.
- Múltiplas sessões/números simultâneos — um único client `whatsapp-web.js` por instância da API.
- Reenvio automático em caso de `disconnected` — reconexão do client é o comportamento nativo da
  lib; reconexão do WS de status do front segue igual ao import (sem retry automático, avisa o
  usuário).
- Qualquer alteração de comportamento do canal Twilio.

## Critérios de aceite
- [ ] `git diff` do PR não toca nenhum arquivo listado em "Regras não-negociáveis".
- [ ] Boot da API sem sessão pareada não derruba a API — `/health` continua `200`.
- [ ] QR aparece no front quando o backend emite `qr`; desaparece e status vira `connected` quando
      o backend emite `ready`.
- [ ] Restart do container da API com sessão já pareada não pede novo QR (volume persistiu).
- [ ] Envio pelo canal whatsapp-web.js usa o mesmo template/PDF do canal Twilio (mesma composição
      de negócio, `NotifyScheduleWhatsAppUseCase` reaproveitado).
- [ ] Pessoa sem `phone`/`gender` vira `skipped` também neste canal (mesma regra, já testada na
      classe reaproveitada).
- [ ] `user_music` recebe `403` nas rotas novas (mesmo RBAC do resto da escrita de `escalacoes`).
- [ ] Botão Twilio existente continua funcionando sem nenhuma mudança de comportamento.

## Validação (auditoria — 2026-07-11)
Pareamento via QR testado manualmente (status virou `connected`), envio real disparado pela tela
de Mídia. Resultado do primeiro teste: 2 de 3 pessoas `skipped` (sem `phone`/`gender`, correto), a
3ª (com os dois campos preenchidos) voltou `error`: `"No LID for user ..."`.

**Pegadinha real**: `send()` montava o chatId direto como `<dígitos>@c.us`. O WhatsApp migrou parte
das contas para resolução por LID (Linked ID) em vez do JID clássico baseado no número — montar o
ID na mão deixou de ser garantidamente válido. Corrigido usando `client.getNumberId(number)`
(`apps/api/src/modules/whatsapp-web/infrastructure/client/whatsapp-web-client.service.ts`), que faz
a resolução de verdade via WhatsApp Web (cobre LID e JID clássico) e retorna `null` de forma limpa
quando o número não está registrado no WhatsApp — esse `null` vira o mesmo erro isolado por pessoa
de sempre, nunca derruba o lote. O helper antigo `toWhatsAppChatId` (construção manual do ID) foi
removido, junto do teste que só cobria ele — não sobrou nenhum outro chamador.

Reenviado após a correção — confirmado pelo usuário que a mensagem (PDF + texto) chegou de fato no
WhatsApp do destinatário. Canal alternativo funcional de ponta a ponta.

## Validação (auditoria — 2026-07-11, v2) — reconexão manual

**Bug real encontrado em teste manual**: depois de vários restarts do backend em dev (hot-reload),
o Chromium do Puppeteer ficou preso em `disconnected`/`qr: null`/`lastError: null` por mais de 2
minutos — `whatsapp-web.js` não tem timeout próprio pra QR/autenticação; quando a página trava
(versão do WhatsApp Web incompatível com o `webVersionCache` local é a causa mais provável), o
client nunca emite `qr`, `ready` nem `auth_failure` — fica parado pra sempre, sem nenhum jeito de
recuperar pela UI. Diagnóstico confirmado via inspeção de processo (`Get-CimInstance
Win32_Process`): só havia UM processo de API e UM Chromium do Puppeteer rodando (não é vazamento de
processo — o `tasklist` conta cada processo-filho do Chromium, comportamento normal de qualquer
instância única de Chromium).

**Correção**: `WhatsAppWebClientService` ganha `reconnect(): Promise<void>` — destrói o client
Puppeteer atual (`client.destroy()`, tolerante a falha se já estiver num estado ruim), **apaga a
pasta de sessão do `LocalAuth`** (`WHATSAPP_WEB_SESSION_DIR`) e cria um `Client` novo do zero,
garantindo que sempre saia um QR code novo pra escanear (nunca tenta "resumir" uma sessão
potencialmente corrompida). Novo endpoint `POST /whatsapp-web/reconnect` (RBAC
`content_admin`/`super_admin`, mesmo tier das rotas de escrita de `escalacoes` que consomem este
canal) — ação explícita, nunca automática. Front mostra botão "Reconectar" no lugar do badge
"Desconectado" quando `status` é `disconnected` ou `auth_failure`.

Ver seção "Backend" acima para o desenho original do módulo — esta reconexão reaproveita a mesma
infraestrutura (`WhatsAppWebStatusBroadcaster`, WS de status), sem endpoint novo de WS.

## Validação (auditoria — 2026-07-13, v3) — desconectar, robustez de reconexão, progresso em tempo real

### Bug real corrigido: `reconnect()` podia ficar preso no client já destruído
`WhatsAppWebClientService.reconnect()` já envolvia `client.destroy()` num try/catch tolerante,
mas o passo seguinte — `await rm(this.sessionDataPath, ...)` — **não** estava protegido. Se `rm()`
rejeitasse (lock de arquivo, gotcha conhecido no Windows em dev, ver memória do projeto; ou
permissão em produção), o método inteiro rejeitava e `this.client` ficava apontando pro client já
destruído no passo anterior, sem NUNCA chegar em `criarClient()`/`initializeClient()` — a mesma
classe de bug que motivou a própria existência de `reconnect()` (client preso, sem `qr`/`ready`/
`auth_failure`, único jeito de sair era reiniciar o processo inteiro da API). Corrigido envolvendo
o `rm()` no mesmo padrão tolerante: `reconnect()` agora **sempre** termina criando um client novo
e chamando `initializeClient()`, não importa o que aconteça nos passos anteriores. Pior consequência
residual se `rm()` falhar: a pasta de sessão pode sobrar parcialmente no disco, e o próximo
`initialize()` do `LocalAuth` pode não confiar nela e cair em `auth_failure`/gerar QR de novo — nunca
mais travar sem gerar nada.

### Botão "Desconectar" — par explícito de "Reconectar"
Até aqui só existia "Reconectar", que é **destrutivo por natureza** (sempre apaga a sessão e gera
QR novo) — não havia um jeito de simplesmente encerrar a sessão sem forçar um re-pareamento
imediato. Novo método `WhatsAppWebClientService.disconnect()`: chama `client.logout()` (logout "de
verdade", avisa o WhatsApp que o aparelho saiu — diferente do reset local de `reconnect()`),
tolerante a falha (mesmo racional), seta `status: 'disconnected'`/`qr: null` e emite
`disconnected('manual')` pro broadcaster propagar — **não** apaga a pasta de sessão nem reinicia
sozinho, fica desconectado até o usuário clicar em "Reconectar" de novo. Novo endpoint `POST
/whatsapp-web/disconnect` (mesmo RBAC `content_admin`/`super_admin` das rotas irmãs). No front, o
indicador (`WhatsAppWebStatusIndicator`) ganha um botão "Desconectar" (ícone `LogOut`, mesmo estilo
visual do "Reconectar") quando `status === 'connected'`, atrás de um `AlertDialog` de confirmação —
avisa que a sessão é compartilhada por todo mundo que usa a tela, não uma sessão pessoal de quem
clicou.

### Robustez do `reconnect` do controller — nunca 500 cru
`WhatsAppWebStatusController.reconnect`/`disconnect` envolvem a chamada ao client em try/catch —
mesmo que algo inesperado escape da tolerância interna do `WhatsAppWebClientService`, a resposta
HTTP sempre sai `202` com `client.getSnapshot()` (que reflete o estado real, inclusive
`auth_failure`/`lastError` preenchido quando algo deu errado). Resolve o pedido original: "se der
erro de CORS/500 ao reconectar, só gere um QR novo, não trave" — o snapshot é sempre um estado
válido pro front continuar tentando, nunca uma resposta quebrada. No front, `useWhatsAppWebStatus`
teve a lógica de `refreshFromRest` extraída do `useEffect` pra ser reaproveitável — agora, se a
própria chamada de `reconnect()`/`disconnect()` falhar antes de chegar no backend (CORS, rede), o
hook dispara um refetch REST do status em vez de só silenciar o erro; sem isso, o indicador ficava
preso no último snapshot conhecido mesmo quando a reconexão nem chegou a rodar no servidor.

### Progresso em tempo real do envio (só canal alternativo — Twilio 100% inalterado)
O envio pelo canal alternativo deixou de ser síncrono. `POST
.../notify-whatsapp-web` agora gera um `sendId` (`randomUUID()`), responde **imediatamente**
`202 { sendId }`, e roda `NotifyScheduleWhatsAppUseCase.execute(...)` em background — o use case
ganhou um parâmetro opcional `onPersonResult?: (result) => void`, chamado logo após cada pessoa ser
resolvida (sent/skipped/error), com **0 mudança de comportamento** pra quem não passa esse
parâmetro (o canal Twilio nunca passa, continua síncrono e devolvendo o array completo como
sempre).

Cada resultado por pessoa é repassado ao `WhatsAppWebStatusBroadcaster`, que reaproveita a MESMA
conexão WS de status já aberta pela tela (nenhum socket/rota novos) com dois tipos de mensagem
novos: `send_progress` (`{ sendId, result }`, uma por pessoa) e `send_completed` (`{ sendId,
results }`, ao final). O broadcaster também guarda o progresso do envio mais recente em memória
(`getSendProgressSnapshot()`), exposto via `GET /whatsapp-web/send-progress` (mesmo RBAC das rotas
irmãs) — fallback REST exigido pela skill `websocket-progress-pattern` caso o WS caia no meio de um
envio.

**Desvio deliberado da skill `websocket-progress-pattern`**: a regra "nunca por unidade, sempre por
lote" existe para evitar inundar o socket num import de milhares de linhas (ver import de planilha
financeira, que emite a cada ~50 linhas). Aqui o "lote" típico é de poucas pessoas — uma escala
mensal tem tipicamente menos de 10 pessoas distintas — então granularidade por PESSOA é a
granularidade correta neste caso específico; não inunda nada e dá o feedback mais fino possível
justamente onde o volume é pequeno o bastante pra isso ser sempre barato.

No front, `lib/whatsapp-web-socket.ts` ganhou os callbacks `onSendProgress`/`onSendCompleted`
(mesma conexão, nunca um segundo `WebSocket`), despachados por `useWhatsAppWebStatus` direto pras
novas ações do `whatsapp-web-connection.store.ts` (`startSendProgress`/`appendSendResult`/
`completeSendProgress`, estado `sendProgress: { sendId, results, done } | null`). Novo componente
`WhatsAppWebNotifyDialog` (`apps/admin/src/modules/escalacoes/components/`, variante irmã de
`WhatsAppNotifyDialog` do Twilio, que continua 100% intocado) mostra cada pessoa
aparecendo/atualizando ao vivo conforme os eventos chegam, com contador "X de Y processados" (Y é o
total de pessoas distintas escaladas no período, já calculado pela própria tabela — o backend nunca
informa esse total antecipadamente). O botão "Enviar por WhatsApp (canal alternativo)" na tabela
passou a usar esse fluxo assíncrono; o botão "Enviar por WhatsApp" (Twilio) e seu diálogo continuam
exatamente como estavam.

### 3 modos de envio também disponíveis no canal alternativo
Ver `specs/escalacoes-whatsapp-notificacao.md`, "3 modos de envio" (2026-07-13), pra descrição
completa. Aqui só o que é específico do canal alternativo: `notify-whatsapp-web` reaproveita o
MESMO fluxo assíncrono já existente (`202 { sendId }` + progresso via WS) pro modo `individual` —
`full-to-all` segue exatamente o mesmo padrão (progresso por pessoa via `onPersonResult`, reportado
ao `WhatsAppWebStatusBroadcaster`); `full-to-number` também roda em background e conclui o tracker
com um único resultado (sem progresso intermediário, já que é um envio só). Nenhuma rota nova —
`POST /whatsapp-web/... ` não existe; o disparo continua sendo
`POST /escalacoes/schedule-assignments/notify-whatsapp-web`, com `mode` no corpo decidindo o
caminho. `NotifyFullScheduleWhatsAppUseCase` é instanciado duas vezes no `composition-root.ts`
(Twilio + canal alternativo), mesmo padrão de composição em dobro já usado por
`NotifyScheduleWhatsAppUseCase`.

`WhatsAppWebNotifyDialog` ganhou o mesmo estágio de seleção de modo do diálogo Twilio (reaproveita
o componente compartilhado `WhatsAppNotifyModeSelector`) — o contador "X de Y processados" mostra
`Y = 1` quando o modo é `full-to-number` (só uma pessoa/número processado), em vez do total de
pessoas distintas da escala.

### Extra: selo "Usuário removido" na tabela de Escalações
Consumido `UserDirectoryPort.findRemovedUserIds` (ver `specs/exclusao-completa-usuario.md`) em
`ListScheduleAssignmentsUseCase` — `GET /escalacoes/schedule-assignments` agora devolve
`userRemoved: boolean` por linha. A tabela (`midia-schedule-table.tsx`) mostra um ícone `UserRoundX`
cinza ao lado do nome quando `userRemoved` é `true`, com um `title` explicando que o nome exibido é
um registro histórico — `ScheduleAssignment.userName` já é um snapshot feito no momento da escala,
nunca um join vivo, então o nome continua correto mesmo com o usuário excluído por completo.

## Validação (auditoria — 2026-07-13, v4) — reconexão automática do WS de status

### Mudança de decisão: `openWhatsAppWebStatusSocket` ganhou reconexão automática
Até aqui o WS de status era DE PROPÓSITO sem reconexão automática (ver v1/v3 acima) — ao cair
(`onclose`/`onerror`), só disparava `onSocketIssue` e quem consumia caía pro fallback REST
(polling via `useWhatsAppWebStatus`/`refreshFromRest`). Testado ao vivo pelo usuário, essa decisão
foi revista: `apps/admin/src/modules/whatsapp-web/lib/whatsapp-web-socket.ts` agora tenta
reconectar sozinho com backoff exponencial (1s/2s/4s/8s/16s, `MAX_RECONNECT_ATTEMPTS = 5`) toda vez
que a conexão cai de forma não-intencional — o fallback REST continua rodando em paralelo como rede
de segurança (`onSocketIssue` dispara em toda queda, não só na primeira), nunca foi removido.

Dois callbacks novos em `WhatsAppWebSocketCallbacks`:
- `onReconnectAttempt?(attempt, maxAttempts)` — chamado a cada nova tentativa (não no fallback
  REST). `hooks/use-whatsapp-web-status.ts` usa isso pra mostrar um toast só na 1ª tentativa de
  cada queda ("Conexão em tempo real perdida… Tentando reconectar automaticamente…"), nunca um
  toast por tentativa (evita spam durante o backoff).
- `onReconnectExhausted?()` — chamado quando as 5 tentativas esgotam sem sucesso. Presume-se sessão
  expirada (o token enviado na 1ª mensagem pode não ser mais válido) e o hook aciona
  `triggerSessionExpired()` — uma função nova exportada por `apps/admin/src/lib/api-client.ts` que
  reaproveita o MESMO fluxo que o interceptor de resposta 401 já usa (limpa `AuthProvider`, mostra o
  toast "Sessão expirada", `RoleGuard` redireciona pro `/login` sozinho). Nenhum fluxo de logout
  paralelo foi inventado — é literalmente o mesmo caminho, só acionado por um gatilho diferente
  (esgotar reconexão de WS em vez de um 401 HTTP).

O contador de tentativas zera assim que uma reconexão tem sucesso (`open` do novo `WebSocket`) —
uma queda nova depois de uma reconexão bem-sucedida volta a ter as 5 tentativas completas, nunca
soma com quedas anteriores. `close()` intencional (chamado no cleanup do `useEffect`) cancela
qualquer timer de reconexão pendente — nunca reconecta depois de um fechamento de propósito.

Teste: `whatsapp-web-socket.spec.ts` ganhou 4 casos novos — reconexão bem-sucedida após 1-2 falhas
(com reset do contador confirmado numa queda subsequente), esgotar as 5 tentativas → aciona
`onReconnectExhausted`, e `close()` durante o backoff cancela o timer pendente (nunca cria um
`WebSocket` novo depois).

### Critérios de aceite (incremento)
- [x] Queda não-intencional do WS tenta reconectar automaticamente com backoff (1s, 2s, 4s, 8s,
      16s), no máximo 5 tentativas.
- [x] Fallback REST (polling) continua rodando em paralelo durante as tentativas — não é mais a
      única saída, mas não foi removido.
- [x] Esgotar as 5 tentativas aciona o MESMO fluxo de sessão expirada do interceptor 401 (toast +
      limpeza de sessão + redirect via `RoleGuard`), nunca um fluxo de logout paralelo.
- [x] Reconexão bem-sucedida zera o contador de tentativas.
- [x] `close()` intencional cancela qualquer timer de reconexão pendente.
