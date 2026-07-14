# Spec: Fila de moderação de comentários no admin

## Objetivo

Comentários nascem sempre `pending` (`specs/post-engagement.md`) e só ficam públicos depois que um
`content_admin` aprova. Este spec cobre a tela de moderação — hoje não existe nenhuma UI para isso.

## Onde vive

Nova aba dentro de `apps/admin/src/modules/content` (não um módulo de front separado, mesmo o
backend sendo o módulo `engagement`) — RBAC igual ao resto do módulo (`content_admin`,
`super_admin`), reaproveita a estrutura de tabs já existente em `content-page.tsx`. O boundary de
backend não precisa vazar para a organização do front: para quem modera, é só mais uma aba de
"Conteúdo".

## Padrão de UI

Segue `content-crud-conventions` (tabela + painel lateral + diálogo de confirmação) em vez do
padrão de aprovação inline usado em "Usuários" (que funciona para poucos cadastros pendentes, mas
não escala para o volume potencialmente maior de comentários):
- Tabela: autor, trecho do comentário, post relacionado (link/preview), data de envio, status.
- Filtro por status (`pending` default, `approved`, `rejected`) — `pending` é a fila de trabalho
  principal, os outros dois servem de histórico/auditoria.
- Ação por linha: aprovar / rejeitar (`PATCH /admin/comments/:id`), com diálogo de confirmação para
  rejeitar (ação com efeito de "esconder permanentemente" da visão do visitante que comentou, vale
  uma confirmação — aprovar não precisa, é reversível trocando o filtro e rejeitando depois).
- Contagem de pendentes visível no título/subtítulo da aba (mesmo padrão de badge usado em outros
  módulos), para o `content_admin` notar sem precisar abrir a aba.

## Estados obrigatórios

Skeleton (linhas de tabela), empty state específico por filtro ("Nenhum comentário pendente" é uma
mensagem boa, não um vazio genérico — reforça que a fila está em dia), fallback de erro com retry.

## Fora de escopo (este spec)

- Notificação proativa (e-mail/WhatsApp) de novo comentário pendente — v1 depende de checagem
  manual da aba.
- Edição do texto do comentário pelo `content_admin` (só aprovar/rejeitar, nunca alterar o
  conteúdo escrito pelo visitante).

## Critérios de aceite

- [ ] `financial_manager`/`user_music` não veem a aba/ação de moderação.
- [ ] `content_admin` vê a fila de pendentes ordenada por mais antigo primeiro, aprova e rejeita
      com o estado da tabela atualizando sem F5.
- [ ] Comentário aprovado passa a aparecer em `GET /posts/:id/comments` no site (verificação
      cruzada com `specs/post-engagement-site-ui.md`).
- [ ] Trocar o filtro de status atualiza a tabela com skeleton durante o carregamento.
- [ ] Sem comentário nenhum no filtro selecionado: empty state específico, nunca tabela em branco
      sem explicação.

Testes: componente (Vitest) para os estados obrigatórios e a troca de filtro; `run-ui-quality-gate`
antes de considerar o PR pronto.
