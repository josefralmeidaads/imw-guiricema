---
name: review-auth-visual-lock
description: Use ao revisar um diff do redesign do admin para garantir ZERO diff visual nas telas de login/cadastro/aprovação pendente (e componentes exclusivos de auth) e que apps/site não foi tocado. Checklist operacional da trava de auth.
---

# Revisão da trava visual de autenticação

Checklist operacional que reforça `specs/auth-visual-lock.md`. Rodar ao fim de cada fase, antes do
merge (o agente `auth-protection-reviewer` usa isto).

## Passo 1 — nenhum arquivo travado no diff
`git diff --name-only` NÃO pode conter nenhum destes (Lista A):
- `apps/admin/src/modules/auth/login-page.tsx`
- `apps/admin/src/modules/auth/register-page.tsx`
- `apps/admin/src/modules/auth/pending-approval-page.tsx`
- `apps/admin/src/modules/auth/components/button.tsx` (AuthButton)
- `apps/admin/src/modules/auth/components/card.tsx` (AuthCard*)
- `apps/admin/src/modules/auth/components/input.tsx` (AuthInput)
- `apps/admin/src/modules/auth/components/label.tsx` (AuthLabel)
- `apps/admin/src/modules/auth/components/auth-password-input.tsx`
- `apps/admin/src/modules/auth/components/auth-background-video.tsx`
- `apps/admin/src/modules/auth/components/google-icon.tsx`
- `apps/admin/src/modules/auth/google-auth-button.tsx`
- `apps/admin/public/auth/auth-background.mp4`

## Passo 2 — arquivos de lógica de auth (Lista B) só com justificativa
Se `auth-context.tsx`/`role-guard.tsx`/`use-google-identity-script.ts`/`use-webauthn-availability.ts`/
`webauthn-api.ts`/`google-identity.d.ts` aparecem: exigir justificativa técnica escrita e confirmar
que o diff é não-visual e não-comportamental. `RoleGuard` nunca afrouxado.

## Passo 3 — apps/site intocado
`git diff --name-only` não contém `apps/site/**`.

## Passo 4 — `/pendente` sensível a token (risco P-1)
É a única tela de auth que usa `Card`/`Button` do kit + `bg-bg`. Se a fase mexeu em token ou componente
do kit, exigir screenshot idêntico de `/pendente` (claro e escuro do SO).

## Passo 5 — evidência visual
Screenshot de `/login` `/cadastro` `/pendente` idêntico ao baseline (diff vazio). Qualquer pixel = bloqueio.

## Veredito
APROVADO só com os 5 passos satisfeitos. Senão, BLOQUEIO com o arquivo/pixel ofensor.
