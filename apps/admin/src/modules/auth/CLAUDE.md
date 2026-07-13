# apps/admin/src/modules/auth — Autenticação (front)

## O que vive aqui
- `auth-context.tsx` — único `AuthContext` real do app (ver `apps/admin/CLAUDE.md`), estado de sessão,
  refresh automático de token em 401 (ver `lib/api-client.ts`).
- `login-page.tsx` / `register-page.tsx` — formulários locais (React Hook Form + Zod).
- `google-auth-button.tsx` / `use-google-identity-script.ts` — login com Google (Identity Services).
- `role-guard.tsx` — redireciona pro `/login` quando `status === 'unauthenticated'`.
- `pending-approval-page.tsx` — tela de cadastro aguardando aprovação (`role: null`).

## Login biométrico (WebAuthn/Passkeys)
Escopo do subagent `webauthn-specialist` — ver `specs/webauthn-biometric-login.md` e a skill
`webauthn-passkeys`. É um método de login A MAIS, nunca substitui e-mail+senha nem Google:
- Botão "Entrar com biometria" em `login-page.tsx`, visível só quando o navegador suporta WebAuthn
  (`window.PublicKeyCredential`) e o e-mail digitado tem credencial cadastrada.
- Cadastro/remoção de credencial só com sessão já ativa (por outro método) — nunca "criar conta só
  com biometria". Cada usuário só mexe nas próprias credenciais.
- Usa `@simplewebauthn/browser` (`startRegistration`/`startAuthentication`) — nunca reimplementar a
  cerimônia na mão.
