# specs/admin-redesign-fase-5-demais-paginas.md — Continuação da Fase 5 de `admin-redesign.md`

## Contexto

`specs/admin-redesign.md` define 6 fases; a Fase 5 ("demais páginas autenticadas": Financeiro,
Conteúdo, Usuários, Segurança, Home) nunca foi executada — ficou como placeholder de 6 linhas desde
a Fase 4 (Escalações/Mídia, priorizada). O usuário pediu explicitamente um "redesign completo, igual
shadcn.io, com bordas coloridas, mais animações, mais intuitivo, tooltips do shadcn" em todos os
menus do admin, usando como exemplo concreto o Sheet "Novo usuário" (`create-user-sheet.tsx`) —
exatamente o escopo da Fase 5. Este documento é o plano de execução dessa fase, substituindo o
placeholder original.

## Decisões de design

### Radius
Não criar um token `--radius`/`borderRadius` novo — `index.css` já registra a decisão de rejeitar
isso ("nenhuma CSS var de radius nova, seria token morto"). Em vez disso, **formalizar por escrito a
convenção já de fato em uso** e corrigir as 4 inconsistências reais encontradas:
- `rounded-xl` = padrão de superfícies de topo (Card, Sheet, Dialog).
- `rounded-lg` = padrão de controles interativos (Button, inputs, ícone-caixa, itens de nav, Tooltip).
- Correções: `Card` (ui-kit) radius padrão `rounded-md` → `rounded-xl`; `TooltipContent` `rounded-sm`
  → `rounded-lg`; botão de logout em `dashboard-layout.tsx` e `SidebarUserCard`
  `rounded-md` → `rounded-lg`; `Button` (ui-kit) ganha `rounded-lg` **dentro** das variantes
  `outline`/`subtle`/`destructive`/`dark` (nova, ver abaixo) individualmente — nunca no `base` nem em
  `primary`/`ghost`/`secondary` (variantes de marca/auth).

### Sombra
Mesma lógica — sem token novo, só a escalada padrão do Tailwind (`shadow-sm`→`hover:shadow-md`) já
em uso. A única peça genuinamente nova é a variante `dark` do Button (abaixo), com uma sombra colorida
que acompanha dinamicamente a cor de fundo do próprio botão.

### O botão "Criar usuário" (preto) — nova variante `dark`, nunca tocar `secondary`
`variant="secondary"` do `Button` (terracota/quase-preto) é usado tanto por Sheets do dashboard
(Financeiro, Conteúdo, Usuários, Segurança) quanto por **`pending-approval-page.tsx`** (tela travada,
Lista A de `specs/auth-visual-lock.md`) e `google-auth-button.tsx` (login/cadastro). A string de
classe dessa variante **não pode ser tocada**, nem para adicionar radius/sombra.

Decisão (confirmada com o usuário via pergunta direta sobre o comportamento exato desejado): nova
variante `dark`, preenchimento `bg-ink text-bg` (mesmo par de alto-contraste que o `Tooltip` já usa —
preto no tema claro, inverte para claro no tema escuro) e a **sombra usa a mesma variável `--ink`** do
preenchimento:
```
hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgb(var(--ink)/0.45)]
```
Isso garante que a cor da sombra sempre acompanha a cor atual do fundo do botão, em qualquer tema —
o mecanismo exato que o usuário descreveu (sombra = cor do background do botão no momento, não uma
cor fixa separada), sem depender de qual token o preenchimento acaba resolvendo.

Migração incremental: só os ~11 usos de `variant="secondary"` em Sheets **não travados** migram para
`variant="dark"`, um módulo por vez, dentro da fase daquele módulo — nunca em lote. `pending-approval-page.tsx`
e `google-auth-button.tsx` mantêm `variant="secondary"` para sempre, byte a byte.

### `SectionCardHeader` — promover para `packages/ui-kit`
Já recomendado em `specs/component-inventory.md` (dívida técnica documentada, não ideia nova). Existem
hoje 4 cópias divergentes (Escalações — mais completa, com `shadow-sm`+`group-hover:scale-105`+
`motion-reduce`; Usuários; Financeiro — sem hover/shadow; Segurança — sem shadow/scale, ícone
hardcoded). Promover a versão de Escalações para `packages/ui-kit/src/components/section-card-header.tsx`
(zero tokens novos, `accentColor` continua sendo hex arbitrário passado via `style` inline pelo
chamador — seguro para o app compartilhado). Cada uma das 4 migrações de call site acontece dentro da
fase do próprio módulo, não na fase 5.0, para que o diff visual fique junto do contexto que o revisa.

## Escopo

**Dentro**: Usuários (`modules/users`), Segurança (`modules/auth/security-page.tsx` — não é tela de
auth travada, é uma página normal do shell autenticado), Financeiro (`modules/financeiro`), Conteúdo
(`modules/content`), Home (`pages/dashboard-home-page.tsx`), Analytics (`modules/analytics`).
Opcionalmente, ajustes pontuais de consistência em Escalações (não um re-redesign completo — acabou
de ser feito).

**Fora**: `login-page.tsx`, `register-page.tsx`, `pending-approval-page.tsx` e todo componente
exclusivo de auth (Lista A de `specs/auth-visual-lock.md`); `apps/site` inteiro.

## Plano de execução por fases

| Fase | Escopo | Dono | Depende de |
|---|---|---|---|
| 5.0 | Camada compartilhada: `Button` variante `dark` + radius por variante, `Card`/`Tooltip` radius, logout/`SidebarUserCard` radius, `SectionCardHeader` promovido | `design-system-specialist` + `shadcn-specialist` | nada (bloqueante p/ todas) |
| 5.1 | Usuários — `create-user-sheet.tsx` (agrupamento em seções, o próprio exemplo do usuário), demais Sheets, `hard-delete-user-dialog.tsx` (só visual) | `frontend-refactor-specialist` + `users-specialist` | 5.0 |
| 5.2 | Segurança — `security-page.tsx`, `register-webauthn-credential-sheet.tsx` | `frontend-refactor-specialist` | 5.0 |
| 5.3 | Financeiro — `dashboard-section.tsx`, Sheets de culto/relatório | `frontend-refactor-specialist` + `financeiro-specialist` | 5.0 |
| 5.4 | Conteúdo — `post-form-sheet.tsx`, `carousel-form-sheet.tsx` | `frontend-refactor-specialist` + `content-specialist` | 5.0 |
| 5.5 | Home + Analytics | `frontend-refactor-specialist` + `chart-visualization-specialist` | 5.0 |
| 5.6 | Escalações (ajustes pontuais, opcional) | `escalacoes-specialist` | 5.0 |
| 5.7 | Fechamento: responsividade, a11y, qa gate completo, auth-lock final, regressão visual | `responsive-layout-specialist`, `accessibility-reviewer`, `qa-test-specialist`, `auth-protection-reviewer`, `visual-regression-reviewer` | todas acima |

Fases 5.1-5.6 são independentes entre si (todas só dependem de 5.0), mas cada uma tem seu próprio
gate — não misturar módulos no mesmo commit/revisão.

## Riscos

1. **Acoplamento `secondary`/`pending-approval-page`** (acima) — risco #1, mitigado pela nova
   variante `dark` isolada.
2. **`twMerge`** (`packages/ui-kit/src/lib/cn.ts`, via `cn()`) resolve classes conflitantes por
   ordem — permite radius por-variante sem tocar o `base`, mas exige atenção pra não reintroduzir um
   `rounded-*` conflitante em `className` de call site que acabe brigando com a variante.
3. **`SectionCardHeader` com 4 cópias divergentes** — a promoção precisa preservar o comportamento de
   cada uma (nenhuma perde o hover/shadow que não tinha antes sem isso ser uma decisão consciente e
   registrada na fase do módulo).
4. **`e2e/financeiro/theme-and-sidebar.spec.ts`** hard-codeia `w-60`/`w-[68px]` — não tocar larguras
   do sidebar nesta fase.
5. **Regras de negócio intocáveis**: cota orçamentária e `category-colors.ts` (Financeiro), RBAC
   `super_admin`-only e os dois botões de exclusão nunca visualmente confundidos (Usuários), ceremônia
   WebAuthn (Segurança), derivação de cor de `analytics/lib/colors.ts` (Analytics).

## Critérios de aceite

- Todos os globais de `specs/admin-redesign.md` ("Critérios de aceite (globais)").
- Zero diff visual em `/login`, `/cadastro`, `/pendente`; zero diff em `apps/site`.
- Nova variante `dark` do `Button` nunca aparece com a mesma string de classe da `secondary`.
- `pending-approval-page.tsx` e `google-auth-button.tsx` continuam usando `variant="secondary"` sem
  nenhuma mudança de resultado visual.
- Contraste AA da variante `dark` verificado nos dois temas (combinação nova, nunca usada em `Button`
  antes).

## Quality gates por fase

- Fase 5.0: `run-ui-quality-gate` completo + `auth-protection-reviewer`/`review-auth-visual-lock` com
  atenção especial ao screenshot de `/pendente` — precisa vir com diff de pixel vazio antes de
  qualquer fase de módulo começar.
- Fases 5.1-5.6: `audit-admin-page` antes de tocar a tela, especialista de domínio confirma regra de
  negócio intocada, typecheck/lint/test local.
- Fase 5.7: bateria completa (`run-ui-quality-gate`) + `accessibility-reviewer` +
  `visual-regression-reviewer` + `auth-protection-reviewer` final no diff inteiro da branch.
