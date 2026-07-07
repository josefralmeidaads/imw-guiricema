---
name: admin-visual-redesign-workflow
description: Use ao redesenhar visualmente qualquer tela de apps/admin a partir de uma referência externa (Dribbble, Figma, screenshot/vídeo) — extrai tokens sem quebrar contrato de dados/comportamento.
---

# Workflow de redesign visual — apps/admin

## Processo
1. Referência visual sempre vem de imagem/screenshot/frame de vídeo fornecido pelo
   usuário (Dribbble e sites de design similares são SPAs — não dá pra extrair
   layout/cor via fetch de texto, e vídeo não é lido por ferramenta de leitura de
   arquivo). Peça o anexo antes de estimar qualquer token de cor/tipografia.
2. Extraia da referência: paleta (cores exatas, ainda que aproximadas por olho),
   raio de borda, espaçamento, estilo de sombra/elevação/glass, tratamento de foco
   em inputs, hierarquia tipográfica.
3. Adapte aos campos e ao fluxo que já existem — uma referência pode ter campos ou
   estrutura (ex.: tabs "Sign up"/"Sign in" num único modal) diferentes da tela real
   do Admin. Nunca adicione campo novo ou mude arquitetura de rota só para "bater"
   com a referência; primeiro mapeie a referência aos campos/rotas atuais, depois
   estilize.
4. Tokens novos entram em `apps/admin/tailwind.config.js` (nunca hardcoded em
   classe utilitária solta) — seguir o padrão já comentado no arquivo
   (`ink`/`gold`/`terracotta`/`parchment`/`sage` reaproveitados por
   `packages/ui-kit`, cada app define seu próprio valor). Se a referência introduz
   um tema visual muito distinto do resto do admin (ex.: dark/glass numa tela vs.
   paleta neutra clara no dashboard), escopar esse tema à tela/módulo em questão,
   não sobrescrever os tokens globais do app inteiro.
5. Escopo por tela, não por app inteiro: redesenhar uma tela (ex. Login) não
   implica redesenhar `dashboard-layout.tsx` ou o shell principal na mesma tarefa,
   a menos que pedido explicitamente.

## O que nunca muda num redesign visual
- Schema Zod do formulário (`packages/shared/schemas`) — troca de visual não é
  troca de validação.
- Fluxo de erro/sucesso existente (ex.: mensagem específica de 401 no login,
  redirect pós-cadastro via `location.state`).
- Rotas e navegação entre telas (ex. link para `/cadastro` a partir do login) —
  mesmo que a referência una tudo num único componente com tabs, se o Admin já
  separa em rotas distintas, o redesign preserva as rotas e só reaproveita o
  estilo visual do toggle/tab como navegação entre elas.
- RBAC — nenhum redesign remove `RoleGuard` ou muda quem vê o quê.

## Ordem sugerida para o fluxo de auth (login → cadastro → aprovação pendente)
Como o Admin usa o mesmo padrão visual nas 3 telas de `modules/auth`, redesenhar a
primeira (Login) primeiro e tratá-la como referência para as próximas duas
(`register-page.tsx`, `pending-approval-page.tsx`) — não redesenhar as 3 na mesma
tarefa a menos que pedido.
