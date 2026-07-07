# apps/admin — Dashboard (login + conteúdo + financeiro)

## Stack
React 18 + TypeScript + Vite + React Hook Form + Zod + Axios + Shadcn (uso extensivo: Sidebar, Table, Dialog, Sheet/Drawer para painéis laterais, Card, Badge, Tabs, Select, Toast) + Tailwind CSS + Recharts.

## Estrutura
- `src/modules/auth` — login local, Google OAuth, refresh token, guarda de sessão
- `src/modules/content` — CRUD de posts/eventos, upload de imagens, gestão do carousel (ver `src/modules/content/CLAUDE.md`)
- `src/modules/financeiro` — módulo restrito: importação de planilha **e** lançamento manual de dados financeiros, relatórios, dízimos (ver `src/modules/financeiro/CLAUDE.md`)

## RBAC no front
- `RoleGuard` component envolve toda rota de `modules/financeiro` — só renderiza para `role === 'financial_manager' || role === 'super_admin'`.
- `content_admin` nunca vê o item de menu "Financeiro" — nem escondido no DOM, nem lazy-loaded, para não vazar nem o bundle da rota.
- Toda call de API do financeiro já está protegida no backend também — o guard do front é UX, não é a barreira de segurança real.

## Convenções gerais
- Formulários sempre com React Hook Form + `zodResolver`, schema sempre importado de `packages/shared/schemas` (nunca redeclarado aqui).
- Toda ação destrutiva (excluir post, excluir lançamento) passa por `Dialog` de confirmação do Shadcn antes de disparar a call.
- Toda tabela usa o componente `Table` do Shadcn com paginação server-side quando a lista pode crescer (lançamentos financeiros, posts).
- Uploads (imagem de post, planilha financeira) mostram progresso — ver padrão em `websocket-progress-pattern` (skill do projeto).

## Ícones
`lucide-react` em tudo. Padrão de tamanho: `size={18}` em ações de tabela (editar/excluir/revelar), `size={20}` em itens de navegação lateral, `size={16}` em badges/inline. `strokeWidth={1.75}` fixo em todo o projeto.

**Única exceção:** `GoogleIcon` (`src/modules/auth/components/google-icon.tsx`) — logo oficial do Google nas 4 cores da marca, usado só dentro de `GoogleAuthButton` (telas de Login/Cadastro). Autenticidade da marca do provedor OAuth pesa mais que a consistência de ícone aqui; não usar esse padrão para justificar outros ícones fora de `lucide-react`.

## Estado global
- `AuthContext` (`useContext`) — usuário logado, role, funções de login/logout. Único Context real do app; qualquer outra necessidade de estado compartilhado vai para Zustand ou Redux, não para mais um Context.
- Zustand — estado de UI: Sheet de edição aberto/fechado, filtros de tabela ativos, tab selecionada.
- Redux Toolkit — fila de `ImportJob` em andamento (múltiplos imports simultâneos, cada um com progresso via WebSocket). Único uso real hoje; o formulário de lançamento manual (Formulário A/B) acabou não precisando de Redux — React Hook Form já governa o estado de cada Sheet sozinho, sem outro componente distante precisando ler esse estado. Não force Redux nesse formulário só porque o plano original previa isso.

## Estados de UI
Toda tela que busca dado (posts, lançamentos, dashboard) implementa `Skeleton` (Shadcn) no formato do conteúdo final, empty state com ícone Lucide (`Inbox`, `FileText`) e mensagem específica, e fallback de erro com botão de retry.
