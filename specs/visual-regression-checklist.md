# specs/visual-regression-checklist.md — Checklist de regressão visual

> Como comparar antes/depois em cada fase, com foco absoluto em provar **zero diff** nas telas
> travadas de auth. Referência dos "commands" em `specs/admin-redesign.md`.

## Baseline (antes da Fase 2)
Capturar screenshots do estado atual de TODAS as telas, em claro e escuro, nos breakpoints-chave,
e versioná-los (pasta local de baseline, não commitar binários grandes no repo se houver política —
combinar com o time). Sem baseline não há como provar não-regressão.

## Telas a capturar
Autenticadas: `/` (Home), `/conteudo`, `/financeiro` (dashboard + lançamentos + import),
`/usuarios`, `/escalacoes/midia` (com e sem dados; com QR conectado/erro), `/escalacoes/louvor`,
`/seguranca`. Shell: sidebar expandida/colapsada, drawer mobile, header, toasts, `Sheet` aberto,
`AlertDialog`.
**Travadas (auth):** `/login`, `/cadastro`, `/pendente` — estas são a prova principal.

## Breakpoints
320, 375, 768, 1024, 1440, 1920 (e ultrawide se disponível). Tema claro e escuro do toggle.

## Procedimento por fase
1. Antes de começar a fase: confirmar baseline atualizado.
2. Ao terminar a fase: recapturar as telas afetadas + as 3 de auth + `apps/site` (amostra).
3. Diff:
   - **Auth (`/login` `/cadastro` `/pendente`) e `apps/site`**: diff tem que ser **vazio**. Qualquer
     pixel diferente = bloqueio (regra não-negociável, `specs/auth-visual-lock.md`).
   - Telas redesenhadas: diff **esperado**; revisar se a mudança é a pretendida, sem regressão de
     contraste/legibilidade/estado.
4. Rodar `scripts/export-design-system.py` e conferir a seção "Theme coverage" (sem literal neutro
   sem par de tema em código novo).

## Pontos de atenção recorrentes (revisar sempre)
- `/pendente` após recalibrar tokens (usa `Card`/`Button` do kit — sensível a token; risco P-1).
- Gráficos Recharts em dark (cores fixas casadas com token — `specs/charts-and-metrics.md`).
- Sidebar largura colapsada/expandida (teste E2E).
- Estados skeleton/empty/erro (fáceis de esquecer no screenshot — capturar de propósito).
- Zebra striping, seleção em lote e badges de status na tabela de Mídia.

## Ferramenta
Playwright (headed) para capturar de forma reproduzível, ou captura manual no Edge maximizado. Diff
com qualquer comparador de imagem confiável. O importante é a **evidência anexada ao PR de cada fase**.
