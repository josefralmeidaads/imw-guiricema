---
name: visual-page-cloner
description: use when codex must implement, clone, recreate, or adapt a web page from a screenshot, print, figma frame, appshot, or visual reference while following the current repository architecture, page conventions, existing components, design system, routing, api contracts, and an optional local example page. Trigger only when the user explicitly authorizes ui/ux/webdesign/layout changes for the requested scope.
---

# Visual Page Cloner

## Regra principal

Use esta skill somente quando o usuário autorizar explicitamente alteração visual ou pedir claramente para clonar, recriar, implementar ou adaptar uma tela a partir de print, screenshot, Figma, Appshot ou referência visual.

Na ausência dessa autorização, interrompa e aplique a política `preserve-ui-strict` do `AGENT.md`.

## Gatilhos de ativação

Esta skill é ativada quando o usuário usar frases como:

- "conforme o print faça isso"
- "faça igual ao print"
- "igual ao print"
- "analisar o padrão da imagem"
- "mesmo padrão visual de X"
- "clone essa tela"
- "recria essa página"
- "implemente conforme o print"
- "$visual-page-cloner"

Quando ativada, executar obrigatoriamente as **Fases 1 e 2** antes de qualquer edição.

---

## Fase 1 — Análise do print

Antes de olhar o código, analise o print/screenshot fornecido e extraia:

1. **Estrutura visual**: quantas seções, colunas, cards, tabelas, formulários
2. **Hierarquia de títulos**: h1, h2, subtítulos, labels visíveis
3. **Componentes identificáveis**: botões, inputs, selects, badges, ícones, modais
4. **Paleta de cores e tipografia**: cores dominantes, pesos de fonte aparentes
5. **Layout geral**: largura, alinhamento, espaçamento, responsividade visível
6. **Estados visíveis**: loading, vazio, erro, hover, selecionado
7. **Ações e fluxos**: botões de ação, navegação, formulários, validações aparentes
8. **O que NÃO está visível**: campos que precisam de inferência ou backend

Registre o que foi inferido versus o que está explícito no print.

---

## Fase 2 — Análise do padrão do projeto

Após analisar o print, analise a page de referência do projeto. Leia **todos os arquivos dentro da pasta** da page informada — não apenas o `index.tsx`:

```
src/pages/app/<PageDeReferencia>/
├── index.tsx                  ← leia
├── components/
│   ├── *.tsx                  ← leia todos
│   └── **/*.tsx               ← leia todos os subníveis
├── hooks/
│   └── *.ts                   ← leia todos
├── types/
│   └── *.ts                   ← leia todos
├── utils/
│   └── *.ts                   ← leia todos
└── *.ts / *.tsx               ← leia todos na raiz da pasta
```

Extraia desta leitura:

1. **Estrutura de pasta**: como a page organiza seus arquivos
2. **Padrão de imports**: aliases usados (`@/components`, `@/lib`, etc.)
3. **Layout shell**: wrappers, providers, containers, breadcrumbs
4. **Padrão de formulários**: biblioteca (RHF/Yup/Zod), campos, validação, submit
5. **Padrão de tabelas/listagens**: componentes, paginação, filtros
6. **Padrão de cards**: estrutura, props, skeleton/loading
7. **Padrão de chamadas de API**: client HTTP (`authApi`, `axios`), hooks de dados, tratamento de erro
8. **Padrão de estado e navegação**: Redux, `useNavigate`, `location.state`, `useParams`
9. **Padrão de modais de feedback**: `openModalLoading`, `openModalSuccess`, `openModalError`
10. **Tipagem**: interfaces, types, DTOs, adapters/normalizadores

### shadcn-ui — leia também `components.json` e `src/components/ui/*`

11. **Primitivos shadcn usados**: quais componentes de `components/ui/` a page importa (Button, Dialog, Table, Badge, Input, Select, Card, Sheet, Tabs, etc.)
12. **Variantes e props**: como cada primitivo é instanciado — quais `variant`, `size`, `asChild`, `className` são passados
13. **Composição**: padrão de composição de primitivos (ex: `<Card><CardHeader><CardTitle>`)
14. **Radix slots e acessibilidade**: padrões de `asChild`, `aria-*`, `role` usados

### Cores e tokens — leia também `tailwind.config.*` e `src/global.css`

15. **CSS variables de cor**: variáveis definidas em `:root` (ex: `--primary`, `--background`, `--foreground`, `--muted`, `--accent`, `--destructive`)
16. **Classes Tailwind de cor recorrentes**: `text-primary`, `text-zinc-700`, `text-zinc-800`, `bg-zinc-50`, `border-zinc-300` — mapeie quais são usadas para cada intenção (título, subtítulo, label, valor, borda, fundo)
17. **Classes de tipografia recorrentes**: `font-montserrat`, `text-[1.40rem]`, `tracking-tight`, `font-semibold` — mapeie tamanhos e pesos por nível hierárquico
18. **Classes de espaçamento recorrentes**: `px-10`, `py-16`, `mb-8`, `gap-4` — mapeie padrões de padding/margin por contexto (página, seção, card, form)
19. **Classes de borda e radius**: `border-[#d4d4d9]`, `rounded-sm`, `rounded-md` — mapeie por componente
20. **Classes de grid/flex**: padrões de `grid-cols-*`, `lg:grid-cols-*`, `flex`, `items-*`, `justify-*`

Registre quais padrões da referência se aplicam à nova tela e quais não se aplicam.

---

## Fase 3 — Implementação

Com o padrão do print (Fase 1) e o padrão do projeto (Fase 2) em mãos:

1. Construa a estrutura visual seguindo o print como guia
2. Use os padrões técnicos extraídos da page de referência
3. Reutilize componentes existentes do projeto antes de criar novos
4. Preserve imports, aliases, padrões de pasta e convenções observadas
5. Não altere `components/ui/*`, tokens globais ou design system compartilhado
6. Não copie regras de negócio da page de referência que não pertencem à nova tela
7. Se houver API, use `$api-contract-explorer` ou siga a política de API do `AGENT.md`

---

## Entradas esperadas

1. print/screenshot ou referência visual da página desejada
2. página alvo do projeto local como referência de padrão técnico
3. rota ou pasta destino da nova page ou da page a ser alterada
4. autorização explícita do usuário para alteração UI/UX no escopo solicitado

Se alguma entrada estiver ausente, registre o que foi inferido.

---

## Política para fidelidade visual

Use o print como referência para:

- hierarquia visual
- blocos principais
- espaçamento aproximado
- tipografia aproximada conforme tokens existentes
- cores aproximadas conforme design system existente
- estados visíveis
- ícones equivalentes já disponíveis
- densidade da tela
- responsividade básica

Não prometa pixel-perfect quando só houver print. Informe o que foi inferido.

---

## Validação obrigatória

Após implementar:

1. `npm run typecheck` ou `tsc --noEmit`
2. `npm run lint`
3. `npm run build`
4. `npm run test`, quando existir e for viável

Se algum comando não puder ser executado, registre o motivo.

---

## Resposta final obrigatória

1. tipo de patch: `visual-implementation-authorized`
2. escopo visual autorizado
3. page/rota criada ou alterada
4. página local usada como referência
5. arquivos alterados
6. componentes do projeto reutilizados
7. APIs integradas ou mocks usados
8. inferências feitas a partir do print (o que não estava explícito)
9. padrões técnicos extraídos da page de referência
10. validações executadas
11. riscos ou pendências
