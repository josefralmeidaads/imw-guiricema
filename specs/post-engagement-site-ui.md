# Spec: Modal de post no site — curtir + comentar

## Objetivo

`apps/site` hoje não tem página de detalhe de post/evento (landing page única, sem roteamento) nem
qualquer forma de interação além de ler. Este spec cobre a UI no site que consome
`specs/post-engagement.md`: um modal aberto ao clicar no card, com curtida e comentários. Depende de
`specs/visitor-identity.md` (o `X-Visitor-Id` já sai automaticamente via interceptor).

## Por que modal e não rota nova

Decisão do usuário: modal/dialog ao clicar no card, sem introduzir roteamento novo — o site é
intencionalmente uma landing page única hoje, e um router só para esta feature seria uma mudança
estrutural maior do que o pedido justifica. Se no futuro o post precisar de URL própria
(compartilhável), isso vira um spec à parte.

## Comportamento

- Clique no card (`news-grid.tsx`/`events-carousel.tsx`) abre `Dialog` (ui-kit) com: imagem de
  capa, título, descrição completa (hoje truncada no card), data/local se for evento.
- Mesmo `onClick` dispara `trackClick` (`specs/site-analytics-instrumentation.md`) — um único ponto
  de integração, não dois handlers concorrentes.
- Estado "qual post está aberto" em Zustand pequeno (`store/post-modal.store.ts`) — clique nasce nos
  cards, modal renderiza no nível de `App.tsx`, componentes distantes o bastante para justificar
  Zustand em vez de prop drilling (regra de estado do projeto).

## Curtir

- Botão de curtir no rodapé do modal, com contagem (`GET /posts/:id/engagement` ao abrir).
- Otimista: UI atualiza no clique, reverte se `POST /posts/:id/like` falhar (mostra erro
  discreto, não bloqueia o resto do modal).

## Comentar

- Lista de comentários aprovados (`GET /posts/:id/comments`), mais recente primeiro.
- Formulário: nome livre (texto, não verificado/não é login) + campo de comentário.
- Ao enviar (`POST /posts/:id/comments`): mensagem clara de "Comentário enviado, aguardando
  aprovação" — **nunca** mostrado como se já estivesse público (evita o visitante achar que
  comentário sumiu depois, quando na verdade só não foi aprovado ainda).
- Rate limit (5/10min por IP, ver `specs/post-engagement.md`) estourado → mensagem de "Muitos
  comentários enviados, tente novamente em alguns minutos", nunca erro técnico cru.

## Estados obrigatórios

Skeleton ao abrir o modal (enquanto `GET /posts/:id/engagement` + `GET /posts/:id/comments`
carregam), empty state para "nenhum comentário ainda" (mensagem convidativa, não vazio genérico),
fallback de erro com retry se a leitura falhar.

## Fora de escopo (este spec)

- Edição/exclusão de comentário pelo próprio visitante que o escreveu (sem login, não há como
  autenticar autoria depois do envio).
- Resposta em thread (comentário de comentário) — v1 é lista plana.

## Critérios de aceite

- [ ] Clicar num card de notícia ou evento abre o modal com o conteúdo completo.
- [ ] Curtir/descurtir atualiza a contagem imediatamente (otimista) e reflete o estado real após
      confirmação do servidor.
- [ ] Enviar comentário mostra a mensagem de "aguardando aprovação", e o comentário NÃO aparece na
      lista até ser aprovado no admin.
- [ ] Fechar e reabrir o modal do mesmo post mantém o estado de curtida (consistente com
      `likedByVisitor` do backend, não reseta visualmente).
- [ ] Estourar o rate limit de comentário mostra mensagem amigável, não trava o formulário
      permanentemente nem quebra o modal.

Testes: componente (Vitest) para os estados do modal; verificação manual em light/dark e em mobile
(o modal precisa caber em 320px sem overflow).
