# Plano de implementação — Redesign do site público

Plano detalhado, decisões e critérios de aceite estão em
`specs/site-mockup-fidelity-redesign.md` e `specs/site-contact-form.md`. Este
arquivo resume a ordem real de execução (não um plano prévio — a tarefa evoluiu
por instrução do usuário em duas rodadas, registradas abaixo).

## Rodada 1 — tentativa autoral (descartada)
Tokens/header/hero/Electrosphere próprios, direção "dark cinematic" genérica.
Revisada, aprovada em checkpoint — depois **descartada** por instrução do
usuário, que forneceu um mockup HTML concreto e pediu fidelidade estrita a ele.

## Rodada 2 — fidelidade estrita ao mockup (entregue)
1. Resolvidas com o usuário as 3 lacunas de conteúdo real (ministérios, contato,
   redes sociais) — ver spec.
2. Specs anteriores marcadas como supersedidas, novas specs escritas.
3. Contrato `packages/shared/schemas/contact.ts` definido primeiro (trava a
   interface entre backend e frontend antes de paralelizar o trabalho).
4. Backend (`apps/api/modules/contact` + inbox em `apps/admin`) e frontend
   (`apps/site` inteiro) construídos em paralelo por agentes dedicados,
   seguindo os specs.
5. Revisão de arquitetura (`api-architect`), migration (`migration-reviewer`) e
   design (`site-design-specialist`) — cada uma encontrou e corrigiu problemas
   reais (ver `docs/redesign/FINAL-REPORT.md`).
6. Migration aplicada de verdade contra Postgres local.
7. Correções pós-revisão por instrução direta do usuário: seção "Fallbacks de
   produção" restaurada como vitrine própria (além dos empty states reais),
   transição de hover suavizada, credencial de E2E corrigida, 2 desvios de
   copy corrigidos para fidelidade estrita.
8. Bateria completa de testes (unit API, unit admin, E2E admin, lint/typecheck/
   build dos 4 workspaces tocados) + verificação visual real via
   `pnpm dev` + Playwright screenshot.
