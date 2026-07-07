# Spec: Redesign visual do Admin com shadcn/ui oficial (começando pelo Login)

## Objetivo
Substituir progressivamente os componentes hand-rolled de `packages/ui-kit` (Radix
adaptado à mão, estilizado para parecer shadcn) pelos componentes gerados pelo CLI
oficial do shadcn/ui (`npx shadcn add`), mantendo `lucide-react` como único set de
ícones (já exigido por `CLAUDE.md` raiz). Início do trabalho: tela de Login do
`apps/admin` (`apps/admin/src/modules/auth/login-page.tsx`), com direção visual
inspirada em referência de design (screenshot fornecido pelo usuário — pendente,
ver "Abertos").

## Branch
`feature/admin-shadcn-redesign`, a partir de `homolog` — branch de testes internos
para validação visual antes de decidir merge.

## Escopo: componentes shadcn oficiais — isolados no módulo de auth
- **Decisão de escopo (correção após início da implementação):** `Button`, `Input`,
  `Label`, `Card` de `packages/ui-kit` são compartilhados por todo o Admin
  (conteúdo, financeiro, usuários, layout). Trocá-los diretamente no ui-kit pelos
  equivalentes oficiais do shadcn quebraria esses outros call sites (a API de
  `variant` é diferente da atual). Para manter o blast radius restrito ao Login:
  os componentes no padrão oficial shadcn (`cva` + estrutura de referência)
  entram em `apps/admin/src/modules/auth/components/` — novos arquivos, sem tocar
  `packages/ui-kit`.
- `packages/ui-kit` só recebe esses componentes (via `npx shadcn add` de fato) numa
  tarefa futura, quando mais telas do Admin adotarem esse mesmo visual e fizer
  sentido promover para o pacote compartilhado — ver skill
  `shadcn-ui-cli-adoption`.
- Ícones seguem `lucide-react` em 100% dos casos, **com uma exceção documentada**:
  `GoogleIcon` (`apps/admin/src/modules/auth/components/google-icon.tsx`) é o logo
  oficial do Google (4 cores), usado só dentro de `GoogleAuthButton` — pedido
  explícito do usuário para autenticidade da marca do provedor OAuth, com
  referência visual fornecida. Nenhum outro ícone do projeto foge de
  `lucide-react`.
- `apps/site` e o restante do `apps/admin` não são afetados por esta spec.

## Escopo: `apps/admin` — telas de auth (Login e Cadastro)
- Redesenhar `apps/admin/src/modules/auth/login-page.tsx` e
  `apps/admin/src/modules/auth/register-page.tsx` seguindo a referência visual
  fornecida pelo usuário — mesmo visual dark/glass, vídeo de fundo em loop
  (`AuthBackgroundVideo`, compartilhado entre as duas telas) e pill de navegação
  Entrar/Cadastre-se no topo do card (troca a página em vez de trocar aba).
- Manter o contrato de comportamento intacto em cada tela: mesmos schemas Zod
  (`loginSchema`/`registerUserSchema` de `@imw/shared`), mesmos fluxos de erro
  (401/409/429/erro genérico), mesmo `GoogleAuthButton` (com tema `glass` em
  ambas), mesma lógica de `justRegisteredRef`/redirect pós-cadastro.
- Fora do escopo desta rodada: `pending-approval-page.tsx` (mesma família visual,
  mas tela seguinte, tratada depois que o padrão de Login/Cadastro estiver
  validado — ver skill `admin-visual-redesign-workflow`).

## Critérios de aceite
- [ ] `components.json` configurado em `packages/ui-kit`; `npx shadcn add button
      input label card` executado com sucesso
- [ ] `login-page.tsx` usa só componentes gerados pelo CLI (nenhum import dos
      hand-rolled antigos de Button/Input/Label/Card nessa tela)
- [ ] Ícones exclusivamente `lucide-react`
- [ ] `pnpm --filter @imw/ui-kit typecheck` e `pnpm --filter @imw/admin typecheck`
      passam
- [ ] Fluxo de login (sucesso, erro 401, erro genérico, Google OAuth, link cadastro,
      mensagem pós-cadastro) testado manualmente no browser sem regressão
- [ ] `pnpm --filter @imw/site build` continua passando sem mudanças

## Abertos / pendências
- Paleta de cores, tipografia e tokens exatos da referência visual (Dribbble) —
  aguardando screenshot do usuário para extração fiel.
- Ordem de migração dos próximos componentes/telas do Admin após o Login — decidida
  conforme cada tela for priorizada, não nesta spec.
