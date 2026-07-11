# Spec: Notificação da escala de Mídia por WhatsApp

## Objetivo
Depois de gerar a escala automática do mês, permitir que o editor (`content_admin`/`super_admin`) envie, com um clique, uma mensagem de WhatsApp personalizada para cada pessoa escalada — texto de saudação de acordo com o horário do dia e o gênero da pessoa, mais a escala do mês anexada em PDF.

## Escopo
- Dois campos novos no cadastro de usuário: `phone` (telefone BR, formato E.164 `+55DDD9XXXXXXXX` internamente, máscara `(99) 9 9999-9999` no front) e `gender` (`masculino`/`feminino`) — opcionais, preenchidos pelo `super_admin` na criação **ou** edição de um usuário existente (novo Sheet de edição, já que hoje só existe edição de role).
- Botão "Enviar por WhatsApp" na tela de Mídia, ao lado de "Gerar escala do mês" — dispara, pro mês/ano filtrado, uma mensagem por pessoa distinta escalada naquele período.
- Envio via **Twilio WhatsApp API** (ver decisão abaixo) — nunca uma biblioteca não-oficial (risco de banimento de número, fora de escopo aceitável pra uma ferramenta que roda em produção sem supervisão constante).
- PDF da escala por pessoa, gerado com `pdfkit`, hospedado publicamente em `/uploads/escalas/<uuid>.pdf` (mesmo padrão de `LocalImageStorageAdapter`) — Twilio busca o arquivo dessa URL, então **só funciona com o backend acessível publicamente** (produção, `https://api.imwguiricema.com.br`); em dev local (`localhost`/IP de LAN) o envio de mídia falha porque a Twilio não alcança a URL.

## Decisão: por que Twilio, não Meta Cloud API direto nem lib não-oficial
Escolhido pelo usuário entre 3 opções apresentadas:
1. **Twilio WhatsApp** (escolhida) — provedor oficial, camada de sandbox gratuita permite testar hoje (número de teste entra no sandbox mandando `join <código>` antes do primeiro envio). Produção real (mandar pra quem nunca opinou primeiro) exige template de mensagem aprovado pela Meta via Twilio.
2. Meta Cloud API direto — mesma exigência de template aprovado, sem taxa de intermediário, mas setup mais burocrático e sem caminho de teste imediato.
3. Biblioteca não-oficial (Baileys/QR code) — rejeitada: viola termos de uso do WhatsApp, risco de banimento do número, sessão instável.

## Campos novos em `User`
| Campo | Tipo | Regra |
|---|---|---|
| `phone` | `varchar` nullable | Formato armazenado: E.164 BR (`+55` + DDD 2 dígitos + 9 dígitos, sempre com o `9` do celular) — `/^\+55\d{2}9\d{8}$/`. Front aplica máscara `(99) 9 9999-9999` na digitação e conversão para E.164 no submit. |
| `gender` | `varchar` nullable | `'masculino' \| 'feminino'` — usado só pra escolher "meu querido"/"minha querida" no template da mensagem. Sem valor default; ausência não bloqueia o cadastro, só impede o envio de WhatsApp pra essa pessoa (ver regra de skip abaixo). |

## Template da mensagem
```
{saudação por horário}, {"meu querido" | "minha querida"}! Venho, através desta mensagem,
informar com grande prazer e honra que posso contar com você na escala de Mídia deste mês,
{Mês/Ano}. Agradeço muito pela sua participação! Segue em anexo a sua escala. 🙏
```

Saudação por horário (hora local do servidor no momento do envio):
| Faixa | Saudação |
|---|---|
| 06:00–11:59 | Bom dia |
| 12:00–17:59 | Boa tarde |
| 18:00–05:59 (inclui madrugada) | Boa noite |

Regra pura, testável sem I/O — `apps/api/src/modules/escalacoes/domain/rules/build-whatsapp-message.ts`.

## Fluxo de envio
1. Editor clica "Enviar por WhatsApp" na tela de Mídia do mês/ano filtrado.
2. Front mostra confirmação: quantas pessoas vão receber, e quais serão puladas por falta de `phone`/`gender` (nome de cada uma).
3. Confirmado, `POST /escalacoes/schedule-assignments/notify-whatsapp { month, year }` (RBAC: `content_admin`/`super_admin`, mesmo tier de escrita do resto do módulo).
4. Backend agrupa a escala do mês por pessoa (uma vez por pessoa, não por linha), e pra cada uma com `phone` e `gender` preenchidos:
   - Gera o PDF da escala individual (`Data | Dia da semana | Função`, cabeçalho com nome da igreja + pessoa + mês).
   - Salva em `/uploads/escalas/<uuid>.pdf`, monta a URL pública com `request.protocol`/`request.hostname` (mesmo padrão de `UploadController`).
   - Monta a mensagem (regra pura acima).
   - Chama `WhatsAppSenderPort.sendMessage({ to, body, mediaUrl })` — implementação real é `TwilioWhatsAppAdapter`.
5. Resposta lista o resultado por pessoa: `sent` | `skipped` (motivo: sem telefone/gênero) | `error` (falha da API do Twilio, mensagem original preservada). Nunca aborta o lote inteiro por causa de uma pessoa — mesma filosofia de "erro isolado" do import de planilha.
6. Front mostra toast resumindo: "X enviada(s), Y pulada(s), Z com erro."

## Regras não-negociáveis
- Envio de WhatsApp nunca é automático/silencioso — sempre um clique explícito do editor, sempre com confirmação prévia mostrando quem vai receber e quem vai ser pulado.
- `WhatsAppSenderPort` vive em `shared-kernel/services` (capacidade técnica genérica, reaproveitável por outros módulos no futuro) — a composição da mensagem e do PDF (regra de negócio) vive dentro de `modules/escalacoes`, nunca no adapter.
- Credenciais Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`) só em variável de ambiente, nunca hardcoded nem versionadas.
- Uma pessoa sem `phone` ou sem `gender` nunca bloqueia o envio das demais — vira `skipped` na resposta, com o motivo explícito.
- PDF gerado é público (mesma exposição de imagem de post) — sem dado sensível além de nome + escala de mídia, aceitável pro contexto (mesma decisão já tomada pra `/uploads/*` de imagens).

## Fora de escopo
- Envio de WhatsApp para Louvor (Vocal) — não existe ainda, mesma exceção do resto do módulo.
- Preferência de canal (e-mail alternativo, SMS) — só WhatsApp por enquanto.
- Confirmação de leitura/recebimento (webhook de status do Twilio) — a resposta síncrona da API (aceito pra envio) já é o suficiente para o MVP; status de entrega real fica de backlog.
- Edição de `name`/`email` no novo Sheet de perfil — só `phone`/`gender`, o resto continua sem edição (fora de escopo desta feature).
- Upgrade automático de sandbox pra produção Twilio (template aprovado pela Meta) — passo manual do usuário no painel Twilio, fora do alcance do código.

## Critérios de aceite
- [ ] `phone` aceita só o formato BR válido (com DDD + 9); front converte a máscara pro E.164 no submit e exibe o E.164 salvo de volta com máscara.
- [ ] Cadastro/edição sem telefone/gênero continua funcionando normalmente (campos opcionais).
- [ ] Regra pura da mensagem cobre as 3 faixas de horário × 2 gêneros, incluindo os limites exatos (06:00, 12:00, 18:00, 23:59, madrugada).
- [ ] Botão "Enviar por WhatsApp" só aparece pra `content_admin`/`super_admin`.
- [ ] Confirmação prévia lista corretamente quem recebe e quem é pulado antes de disparar o envio.
- [ ] Pessoa sem `phone`/`gender` nunca bloqueia o envio das demais — aparece como `skipped` na resposta.
- [ ] `user_music` recebe `403` na rota de notificação.
- [ ] PDF gerado tem nome da pessoa, mês/ano e todas as datas+funções dela naquele mês.

## Validação (auditoria)
Preenchida após a implementação e teste real de envio.
