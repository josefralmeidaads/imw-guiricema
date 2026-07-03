# Spec: Cadastro de usuário (local + Google) com aprovação pendente

## Objetivo

Hoje não existe nenhuma tela de cadastro — `createUserSchema` e `updateUserRoleSchema` já existem em `packages/shared/schemas/user.ts` e `UserEntity`/`User` já têm `googleId`/`role: UserRole | null` prontos (ver comentários existentes referenciando "usuário novo via Google OAuth"), mas nada os usa: não há rota de registro, não há integração Google real, e não há nenhuma tela de gestão de usuários. Este spec cobre as três pontas necessárias pra fechar esse ciclo.

Decisão confirmada com o usuário (pergunta direta, não assumida): cadastro novo — local **ou** Google — nunca libera acesso automático. Nasce sempre com `role: null` ("pendente"), igual ao design já documentado em `specs/auth-rbac.md` pro fluxo Google. Só um `super_admin` promove manualmente depois. Sem isso, qualquer pessoa com o link do admin viraria `content_admin` sozinha.

## Backend (`apps/api`)

### Schemas novos (`packages/shared/schemas/user.ts`)
- `registerUserSchema` — `{ name, email, password }` (mesmos campos/regras de `createUserSchema`, mas **sem** `role` — nunca aceitar role vindo do cliente numa rota pública).
- `googleLoginSchema` — `{ idToken: z.string() }`.

### Rotas novas (`apps/api/src/modules/auth`)
- `POST /auth/register` — pública. Usa `RegisterUserUseCase`: e-mail único (mesma regra de conflito que já existe pra criação de usuário — 409 se duplicado), hash da senha (`PasswordHasher` já existe), cria `User` com `role: null`, `isActive: true`, `passwordHash` setado, `googleId: null`. Devolve o mesmo shape de `/auth/login` (accessToken + refresh cookie + user) — usuário já fica logado, só sem role, pra ver a tela de "aguardando aprovação" no front (não tem infra de e-mail neste projeto pra um fluxo de "verifique seu e-mail").
- `POST /auth/google` — pública. Usa `GoogleLoginUseCase`: verifica o `idToken` recebido do front com `google-auth-library` (`OAuth2Client.verifyIdToken`, audience = `GOOGLE_CLIENT_ID`) — nunca confiar em payload decodificado sem verificar assinatura. Busca `User` por `googleId` (claim `sub`); se não achar, busca por `email` (claim `email`) pra linkar uma conta local já existente ao Google em vez de duplicar; se não achar nenhuma, cria novo com `role: null`, `passwordHash: null`, `googleId: sub`. Mesmo shape de resposta de `/auth/login`.
- `GET /admin/users` — `requireRole('super_admin')`. Lista usuários (todos os campos exceto `passwordHash`) — usado pra tela de aprovação enxergar quem está com `role: null`.
- `PATCH /admin/users/:id/role` — `requireRole('super_admin')`. Usa `updateUserRoleSchema` (já existe). Nunca deixar um `super_admin` remover o próprio role por acidente (bloquear self-demote se `id === request.user.id` e o novo role não for `super_admin` — 400).

### Config
- Nova env var `GOOGLE_CLIENT_ID` (`apps/api/.env.example`) — Client ID OAuth 2.0 do Google Cloud Console (não é segredo, é público por design do fluxo de ID token, mas ainda assim configurável via env pra trocar entre dev/produção). **Ação manual do usuário fora do escopo deste código**: criar o Client ID no Google Cloud Console (tipo "Web application", Authorized JavaScript origins = `http://localhost:5173` em dev + domínio de produção) — o código só consome o valor, não provisiona credencial no Google.
- Nova dependência `google-auth-library` em `apps/api`.

## Frontend (`apps/admin`)

### Google Identity Services
- Carregado via `<script src="https://accounts.google.com/gsi/client">` (hook `useGoogleIdentityScript`), não um pacote npm — é a forma recomendada pelo próprio Google pra SPA, evita reimplementar o consentimento/renderização do botão.
- Nova env var `VITE_GOOGLE_CLIENT_ID` (`apps/admin/.env.example`) — mesmo Client ID do backend (público por design).

### Telas
- `LoginPage` (`src/modules/auth/login-page.tsx`, existente): mantém o formulário local como está + novo botão "Entrar com Google" abaixo (ícone `Chrome` do lucide-react — **não** o logo oficial do Google, que não existe no lucide e misturaria set de ícones, proibido por `apps/admin/CLAUDE.md`). Link "Não tem conta? Cadastre-se" pra `/cadastro`.
- `RegisterPage` (nova, `src/modules/auth/register-page.tsx`): campos de `registerUserSchema` (nome, e-mail, senha) + mesmo botão Google (mesmo componente compartilhado `GoogleAuthButton`, reaproveitado nas duas telas). Sucesso → usuário logado automaticamente, redireciona pro dashboard, que mostra `PendingApprovalPage` (ver abaixo) já que `role` é `null`.
- `PendingApprovalPage` (nova): tela mostrada no lugar do dashboard quando `user.role === null` — mensagem explicando que a conta foi criada e está aguardando aprovação de um administrador, botão de logout. Nenhum outro componente do shell (sidebar, rotas de módulo) renderiza nesse estado.
- `UsersPage` (nova, só `super_admin`, `src/modules/users/`): lista usuários (`GET /admin/users`), destaque visual pros com `role: null` ("Pendente"), `Select` (Shadcn) por linha pra atribuir role via `PATCH /admin/users/:id/role`. Sem exclusão de usuário neste spec (fora de escopo).

### Mudanças em código existente
- `AuthUser.role` (`auth-context.tsx`) muda de `UserRole` pra `UserRole | null` — é o tipo real que já vem do backend; hoje o front finge que não existe.
- `RoleGuard` ganha um caminho pra `user.role === null`: redireciona pra `/pendente` em vez de quebrar em `allow.includes(null)`.
- `AuthContext` ganha `registerLocal`/`loginWithGoogle` (mesmo padrão de `login`/`logout` já existentes).
- Item de menu "Usuários" no sidebar, visível só pra `super_admin` (mesmo padrão de `canSeeFinanceiro` em `dashboard-layout.tsx`).

## Fora de escopo
- Fluxo de "esqueci minha senha" (não pedido, não existe hoje).
- E-mail transacional (verificação de cadastro, notificação de aprovação) — não há infra de envio de e-mail no projeto.
- Exclusão/desativação de usuário pela `UsersPage` (só aprovação de role).
- Vincular/desvincular Google de uma conta já existente pela UI (o link automático por e-mail no login cobre o caso comum).

## Critérios de aceite
- [ ] `POST /auth/register` com e-mail já cadastrado → 409, nunca cria duplicata.
- [ ] `POST /auth/register` nunca aceita `role` do body (mesmo se o cliente mandar) — sempre nasce `null`.
- [ ] `POST /auth/google` com `idToken` inválido/expirado → 401, nunca cria usuário.
- [ ] `POST /auth/google` com e-mail que já existe como conta local → linka `googleId` à conta existente em vez de duplicar.
- [ ] Usuário com `role: null` autenticado não acessa nenhuma rota `requireRole(...)` — já coberto pelo comportamento existente de `requireRole`, só precisa se manter verdadeiro com as rotas novas.
- [ ] `PATCH /admin/users/:id/role` sem ser `super_admin` → 403.
- [ ] `super_admin` não consegue rebaixar o próprio role via `PATCH /admin/users/:id/role`.
- [ ] Front: login local continua funcionando exatamente como hoje (sem regressão).
- [ ] Front: cadastro local ou via Google → tela de "aguardando aprovação", nunca o dashboard.
- [ ] Front: `super_admin` vê e consegue aprovar um usuário pendente pela `UsersPage`, e no próximo refresh de sessão desse usuário ele já acessa o módulo liberado.
