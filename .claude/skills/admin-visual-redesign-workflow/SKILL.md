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

## Referência canônica atual (2026-07-13) — estética shadcn.io
Usuário forneceu 2 prints do site oficial shadcn.io (home + bloco `dashboard-01`)
como o visual-alvo pra um redesign completo do admin. Características a extrair
dali (aproximadas por olho, ajustar aos tokens já existentes em
`tailwind.config.js`, nunca inventar paleta nova do zero):
- Fundo quase preto no dark mode (`bg-bg`/`bg-surface` bem escuros, não cinza-azulado),
  cards com borda fina de 1px (`border-border`) e `rounded-xl`, sem sombra pesada.
- Hierarquia tipográfica enxuta: título do card em peso médio/semibold, descrição em
  `text-muted`, números grandes (KPI) em peso bold, quase monocromático — cor só
  aparece em badges de variação (`+12.5%`/`-20%`) e em acentos pontuais, nunca o
  card inteiro colorido.
- Botões primários em alto contraste (branco sólido no dark, texto escuro) — CTAs
  secundários com borda fina e fundo transparente/`bg-subtle`.
- Sidebar com grupos de navegação sutis, item ativo com fundo `bg-subtle` discreto
  (nunca cor saturada), ícones alinhados à esquerda do label, avatar+e-mail fixado
  no rodapé.
- Badges/pills sempre `rounded-full`, texto pequeno, contraste alto mas sem gritar.
- Tabelas com checkbox de seleção discreto, linha de cabeçalho em maiúsculas
  pequenas (`text-xs uppercase text-muted`), separadores finos entre linhas.

Antes de rodar um redesign completo do admin ancorado nessa referência: escopar
por tela/módulo mesmo assim (ver regra acima, "Escopo por tela, não por app
inteiro") — um redesign "canônico" novo não é exceção a essa regra, é só a fonte
da paleta/tokens que todas as telas devem convergir, uma de cada vez.

### Escopo explícito do redesign shadcn.io (2026-07-13)
Usuário pediu explicitamente: **não alterar as telas de login/cadastro** (`login-page.tsx`,
`register-page.tsx`, `pending-approval-page.tsx` — já têm tema escuro fixo proposital,
independente do toggle claro/escuro, ver seção "Tema (dark/light)" do `apps/admin/CLAUDE.md`)
e **não alterar `apps/site`** (o site público não faz parte deste redesign). O preset
shadcn.io abaixo se aplica só ao RESTO de `apps/admin` — dashboard, sidebar, Financeiro,
Usuários, Conteúdo, Escalações. Qualquer tarefa de biometria/WebAuthn que mexa em
`login-page.tsx` deve só ADICIONAR um botão seguindo o estilo já existente da tela, nunca
redesenhar a tela em si.

### Preset concreto fornecido pelo usuário (2026-07-13)
Usuário forneceu o preset do customizador de tema do shadcn.io (`b1avsYXFi`) como
base literal de tokens: tema **Blue**, radius **Large**, fonte **Roboto**,
biblioteca de ícones **Lucide** (já é o padrão do projeto, sem mudança aí),
fundo quase preto no dark. O comando oficial pra importar é:
```
pnpm dlx shadcn@latest apply --preset b1avsYXFi
```
Rodar isso DENTRO de `apps/admin` (não na raiz do monorepo) — ele reescreve
`tailwind.config.js`/variáveis CSS de tema/`components.json`, então:
- **Nunca rodar com outro agente editando `apps/admin` em paralelo** — sempre
  antes de começar qualquer outra tarefa visual, ou depois que todas as tarefas
  concorrentes já tiverem terminado e feito commit.
- Depois de aplicar, `git diff` o que o CLI mudou ANTES de seguir — comparar com
  os tokens semânticos já documentados (`bg-bg`/`bg-surface`/`text-ink`/etc. no
  `CLAUDE.md` raiz) e reconciliar nomes, nunca deixar o CLI introduzir uma segunda
  convenção de nome de token paralela à que já existe.
- Reexecutar toda a suíte de teste/typecheck/lint depois — mudança de tema pode
  mexer em snapshot/contraste usado em teste (raro, mas já aconteceu neste
  projeto com o toggle de tema, ver `specs/admin-theme-toggle-sidebar.md`).
