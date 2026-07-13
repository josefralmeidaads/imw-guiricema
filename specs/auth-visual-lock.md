# specs/auth-visual-lock.md — Trava visual das telas de autenticação

> **Documento mais crítico da iniciativa de redesign do admin (`specs/admin-redesign.md`).**
> As próximas fases dependem LITERALMENTE desta lista. Regra não-negociável herdada do usuário
> (ver `specs/admin-redesign-brief-completo.md`, "Regra crítica"): **NENHUM diff visual** nas
> telas de login, cadastro e aprovação pendente, nem em qualquer componente exclusivo dessas
> telas. `apps/site` inteiro também está fora de escopo do redesign.

## Por que esta trava existe
As telas de auth têm um tema **escuro/glass fixo, proposital, independente do toggle claro/escuro**
do admin (ver `apps/admin/CLAUDE.md`, seção "Tema"). Elas foram desenhadas e aprovadas separadamente
(ver `specs/admin-shadcn-redesign.md`). O redesign shadcn.io se aplica só ao **resto** do admin
(dashboard, sidebar, header, Financeiro, Conteúdo, Usuários, Escalações, Segurança). Tocar visualmente
essas telas é regressão, não melhoria.

## Como a trava é reforçada em cada fase
1. `auth-protection-reviewer` (`.claude/agents/auth-protection-reviewer.md`) revisa todo diff antes
   de merge e reprova qualquer alteração que toque um arquivo desta lista com efeito visual.
2. A skill `review-auth-visual-lock` (`.claude/skills/review-auth-visual-lock`) é o checklist operacional.
3. Todos os 12 agentes do redesign listam estes arquivos em "NÃO PODE alterar".
4. Estratégia de verificação: screenshot antes/depois de `/login`, `/cadastro`, `/pendente` em cada
   fase — diff de pixels tem que ser vazio (ver `specs/visual-regression-checklist.md`).

---

## Lista A — Arquivos com TRAVA VISUAL TOTAL (zero diff visual, jamais)
Rotas afetadas: `/login`, `/cadastro`, `/pendente`.

### Telas (páginas)
- `apps/admin/src/modules/auth/login-page.tsx` — rota `/login`. Tema dark/glass fixo (`bg-neutral-950`,
  `AuthCard` translúcido). Contém o botão de biometria (WebAuthn) e o divisor "ou entre com".
- `apps/admin/src/modules/auth/register-page.tsx` — rota `/cadastro`. Mesmo padrão visual do login.
- `apps/admin/src/modules/auth/pending-approval-page.tsx` — rota `/pendente`. **ATENÇÃO ESPECIAL:**
  é a ÚNICA das 3 telas de auth que usa os componentes de `@imw/ui-kit` (`Card`, `Button`,
  `CardTitle`, `CardDescription`) e o token semântico `bg-bg` — portanto é a única sensível a
  mudança de VALOR dos tokens semânticos (ver `specs/preset-b1avsYXFi-impact.md`, risco P-1).
  Login e cadastro usam literais `white/*` e `neutral-*` hardcoded e são naturalmente imunes a
  mudança de token; esta não é.

### Componentes visuais EXCLUSIVOS das telas de auth
- `apps/admin/src/modules/auth/components/auth-background-video.tsx` — vídeo de fundo em loop
  (`/auth/auth-background.mp4`), respeita `prefers-reduced-motion`.
- `apps/admin/src/modules/auth/components/button.tsx` — `AuthButton` (cva, variantes `solid`/`glass`).
- `apps/admin/src/modules/auth/components/card.tsx` — `AuthCard` / `AuthCardHeader` / `AuthCardTitle` /
  `AuthCardDescription` / `AuthCardContent` (dark/glass translúcido).
- `apps/admin/src/modules/auth/components/input.tsx` — `AuthInput` (glass, ícone à esquerda + rightSlot).
- `apps/admin/src/modules/auth/components/auth-password-input.tsx` — `AuthPasswordInput` (mostrar/ocultar).
- `apps/admin/src/modules/auth/components/label.tsx` — `AuthLabel`.
- `apps/admin/src/modules/auth/components/google-icon.tsx` — `GoogleIcon`: logo oficial do Google
  em 4 cores. **Única exceção documentada à regra lucide-only** (ver `apps/admin/CLAUDE.md`). Nunca
  trocar por ícone Lucide nem recolorir.
- `apps/admin/src/modules/auth/google-auth-button.tsx` — `GoogleAuthButton`. Renderiza `AuthButton`
  variante `glass` nas duas telas de auth (login passa `theme="glass"`; cadastro idem). Usado
  **somente** por login/cadastro.

### Asset
- `apps/admin/public/auth/auth-background.mp4` — vídeo de fundo das telas de auth. Não substituir/recomprimir.

---

## Lista B — Arquivos de LÓGICA/COMPORTAMENTO de auth (não são visuais)
Não têm superfície visual própria, mas sustentam o fluxo de login/sessão. Alteração só quando
**estritamente indispensável** (compatibilidade de TypeScript, ajuste de import, provider
compartilhado) e **nunca** com efeito visual ou de comportamento. Não fazem parte do escopo do
redesign — não "aproveitar a viagem" pra refatorá-los.

- `apps/admin/src/modules/auth/auth-context.tsx` — único `AuthContext` real do app; sessão, refresh
  token, login/logout, `loginWithGoogle`, `loginWithWebauthn`, `registerLocal`.
- `apps/admin/src/modules/auth/role-guard.tsx` — `RoleGuard` (redireciona `/login` e `/pendente`).
  **NUNCA remover, contornar ou afrouxar** — é a base do RBAC no front.
- `apps/admin/src/modules/auth/use-google-identity-script.ts` — carregamento do script do GIS.
- `apps/admin/src/modules/auth/use-webauthn-availability.ts` (+ `.spec.ts`) — detecção de credencial
  para exibir o botão de biometria no login.
- `apps/admin/src/modules/auth/webauthn-api.ts` — chamadas de API de WebAuthn.
- `apps/admin/src/modules/auth/google-identity.d.ts` — tipos do Google Identity Services.

---

## Lista C — `apps/site` inteiro: FORA DE ESCOPO
Nenhum arquivo de `apps/site/**` é tocado por esta iniciativa. O redesign é só `apps/admin`.
`packages/ui-kit` é compartilhado com o site — ver a regra de coexistência abaixo.

---

## NÃO travados (podem/devem ser redesenhados, mesmo vivendo em `modules/auth`)
Estes NÃO são telas de auth — são páginas normais do shell autenticado (rota `/seguranca`),
usam tokens semânticos e reagem ao tema. Entram no redesign normalmente:
- `apps/admin/src/modules/auth/security-page.tsx` — rota `/seguranca`, gestão de dispositivos
  biométricos da própria conta.
- `apps/admin/src/modules/auth/components/register-webauthn-credential-sheet.tsx`
- `apps/admin/src/modules/auth/components/delete-webauthn-credential-dialog.tsx`
- `apps/admin/src/modules/auth/hooks/use-webauthn-credentials.ts`

## Cuidado com `packages/ui-kit` (fronteira compartilhada)
`pending-approval-page.tsx` e `security-page.tsx` consomem `Card`/`Button`/`Table`/etc. de
`@imw/ui-kit`. Esses componentes são compartilhados com `apps/site`. Ao migrar um componente do
ui-kit no redesign (via skill `refactor-shadcn-component`/`shadcn-ui-cli-adoption`):
- Verificar que a mudança **não altera visualmente** `pending-approval-page.tsx` (screenshot diff).
- Verificar que `apps/site` continua íntegro (a skill `shadcn-ui-cli-adoption` já exige isso).

## Checklist de aceite da trava (rodar ao fim de CADA fase)
- [ ] `git diff` não mostra nenhum arquivo da Lista A.
- [ ] Se algum arquivo da Lista B aparece no diff, há justificativa técnica escrita e o diff é
      comprovadamente não-visual/não-comportamental.
- [ ] Screenshot de `/login`, `/cadastro`, `/pendente` (claro e escuro do SO) idêntico ao baseline.
- [ ] `apps/site` sem diff.
