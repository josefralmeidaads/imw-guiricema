# Spec — Login biométrico (WebAuthn / Passkeys)

## Contexto e motivação
`apps/admin` hoje tem duas formas de login: e-mail+senha e Google OAuth. O usuário pediu "login por
digital no Android e Face ID no iOS". Como `apps/admin` é uma aplicação **web** (não existe app
nativo Android/iOS neste monorepo), a forma correta de atender isso é o padrão **WebAuthn**
(também vendido ao usuário final como "Passkeys") — API nativa do navegador que já abstrai qual
autenticador de plataforma é acionado (digital no Chrome/Android, Face ID/Touch ID no Safari/iOS,
Windows Hello no desktop). O sistema nunca escreve código específico de plataforma; o
navegador decide.

## Não-negociáveis
- WebAuthn é um **segundo fator/método de login**, nunca substitui e-mail+senha nem Google OAuth —
  o usuário continua podendo entrar pelos métodos já existentes a qualquer momento.
- Biometria só pode ser cadastrada por um usuário **já autenticado** (sessão válida via login
  local ou Google) — nunca existe um fluxo de "criar conta só com biometria". Isso evita que
  alguém registre uma passkey em nome de outra pessoa.
- Cada credencial (`webauthn_credential`) pertence a um usuário e a um dispositivo/navegador
  específico — um usuário pode ter várias (celular, notebook, etc.), cadastradas uma de cada vez.
- `RP ID` (Relying Party ID) é o domínio de produção do admin, **`admin.imwguiricema.com.br`**
  (ver `infra/Caddyfile`) — nunca o domínio da API (`api.imwguiricema.com.br`), porque a cerimônia
  WebAuthn roda no contexto de origem do admin (`navigator.credentials.create/get` só funciona na
  origem que abre o diálogo). Em desenvolvimento local, `localhost` é uma exceção nativa do padrão
  WebAuthn (funciona sem HTTPS) — nunca precisa de certificado local pra testar.
- Contador de assinatura (`signCount`) precisa ser verificado e persistido a cada autenticação —
  se o navegador devolver um contador menor ou igual ao salvo, é indício de clonagem de
  autenticador; rejeitar com erro claro, nunca silenciar.
- Nunca reimplementar a criptografia/verificação de assertion na mão — usar uma lib madura
  (`@simplewebauthn/server` no backend, `@simplewebauthn/browser` no front) já usada por outros
  projetos em produção.

## Fluxo de cadastro (usuário já logado)
1. Usuário acessa a área de "Segurança" (nova seção — decidir se fica em `users-page.tsx` para o
   próprio perfil, ou uma tela nova `apps/admin/src/modules/auth/security-page.tsx`; **cadastro é
   sempre da PRÓPRIA conta**, nunca um super_admin cadastrando biometria para outra pessoa — não
   faz sentido, o autenticador é físico do dono do dispositivo).
2. Front pede um "registration challenge" ao backend (`POST /auth/webauthn/registration-options`,
   autenticado).
3. Front chama `startRegistration` (`@simplewebauthn/browser`) — aciona o prompt nativo
   (digital/Face ID/Windows Hello).
4. Front manda o resultado pro backend (`POST /auth/webauthn/registration-verify`), que verifica e
   persiste a credencial (chave pública, `credentialId`, `signCount`, `transports`, um apelido tipo
   "iPhone do José" pra o usuário reconhecer na lista depois).

## Fluxo de login (sem sessão ainda)
1. Na tela de login, se o navegador reportar suporte a WebAuthn
   (`window.PublicKeyCredential` existe) E o e-mail digitado tiver ao menos uma credencial
   cadastrada, mostrar um botão extra "Entrar com biometria" ao lado de "Entrar" — nunca
   substituir o formulário de senha, é uma opção a mais.
2. Front pede "authentication challenge" (`POST /auth/webauthn/authentication-options`, rota
   pública — precisa do e-mail pra saber quais credenciais oferecer).
3. Front chama `startAuthentication` — aciona o prompt nativo.
4. Front manda o resultado pro backend (`POST /auth/webauthn/authentication-verify`) — mesmo shape
   de resposta de `/auth/login` (`accessToken` + cookie de refresh + `user`), reaproveitando o
   `TokenService`/`RefreshTokenRepository` já existentes (não duplicar emissão de token).

## Dado novo
Nova entidade `WebauthnCredentialEntity` (tabela `webauthn_credential`):
`id`, `userId` (FK pro `user`, sem cascade — mesma regra de integridade referencial do resto do
projeto), `credentialId` (string, único, o ID que o autenticador gera), `publicKey` (bytea/text),
`signCount` (integer), `transports` (string[], nullable), `label` (string, apelido escolhido pelo
usuário no cadastro), `createdAt`, `lastUsedAt` (nullable, atualizado a cada login bem-sucedido).
Migration nova em `apps/api/src/database/migrations/1700000000011-CreateWebauthnCredentialTable.ts`
— **lembrar de rodar de verdade** (`pnpm --filter api migration:run`) contra o Postgres local antes
de considerar pronto, ver a skill `database-migration-workflow` (incidente real anterior desta
mesma sessão).

## Dependências novas
`@simplewebauthn/server` (API) e `@simplewebauthn/browser` (admin) — adicionar via pnpm nos
respectivos `package.json`, nunca implementação manual do protocolo.

## Camadas (Clean Architecture, mesmo padrão do resto de `apps/api`)
- `domain/entities` — `WebauthnCredential`.
- `domain/repositories` — `WebauthnCredentialRepository` (interface).
- `application/use-cases` — `StartWebauthnRegistrationUseCase`, `VerifyWebauthnRegistrationUseCase`,
  `StartWebauthnAuthenticationUseCase`, `VerifyWebauthnAuthenticationUseCase`,
  `ListWebauthnCredentialsUseCase`, `DeleteWebauthnCredentialUseCase` (usuário remove um
  dispositivo perdido/trocado).
- `infrastructure` — `WebauthnCredentialTypeOrmRepository`, wrapper fino sobre
  `@simplewebauthn/server` (as funções da lib são puras o suficiente pra não precisar de "port"
  técnico extra — usar direto nos use cases é aceitável aqui, diferente de WhatsApp que tem
  múltiplos provedores reais).
- `presentation` — novas rotas em `auth.routes.ts` (as 4 do fluxo acima + list/delete), todas com
  schema Zod correspondente em `packages/shared/schemas/auth.ts` (ou arquivo novo
  `webauthn.ts` se fizer mais sentido).

## RBAC
Registration/list/delete exigem sessão válida (qualquer role — cada usuário só mexe nas próprias
credenciais, sem exceção nem para super_admin mexer nas de outra pessoa). Authentication (login)
é pública, como `/auth/login`.

## Fora de escopo (não implementar agora)
- "Lembrar este dispositivo" / step-up authentication.
- Passkeys sincronizadas via conta Google/iCloud (o padrão já suporta nativamente, não exige nada
  extra do backend, mas não é o foco desta entrega).
- Biometria como ÚNICO fator (sempre convive com e-mail/senha ou Google).

## Validação
_(preencher após testar em produção — domínio real `admin.imwguiricema.com.br`, dispositivo Android
com digital e iPhone com Face ID)._
