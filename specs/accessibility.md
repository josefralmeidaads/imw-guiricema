# specs/accessibility.md — Acessibilidade

> Revisão do `accessibility-reviewer` (Fase 6, e por tela). Meta: WCAG AA no que for viável.

## Já presente (preservar)
- Ícones decorativos com `aria-hidden="true"` (padrão em todo o front).
- Botões-ícone com `aria-label` (ex.: "Remover {label}" em `security-page.tsx`, mostrar/ocultar senha).
- `role="alert"` em erros de formulário (login/cadastro).
- `motion-reduce:*` nas transições de sidebar/hover; `AuthBackgroundVideo` pausa em
  `prefers-reduced-motion`.
- `title` como tooltip nativo no item de nav colapsado.
- `aria-expanded` no cabeçalho do grupo de sidebar.

## A garantir no redesign
- **Contraste AA** (texto normal 4.5:1, grande 3:1) em claro e escuro — validar após recalibrar
  tokens (Fase 2). Cuidado com `text-muted` sobre `bg-subtle`.
- **Foco visível** em todos os interativos: token `ring` dedicado (a criar), `focus-visible:ring-2`.
  Nunca `outline: none` sem substituto visível.
- **Landmarks**: `<aside>` (nav), `<header>`, `<main role="main">`; **skip-link** para o conteúdo.
- **Navegação por teclado**: sidebar, drawer mobile (trap de foco, `Esc` fecha), `Sheet`/`AlertDialog`
  (Radix já entrega foco/inert), `DataTable` (seleção via teclado), tabs.
- **`aria-label`/`aria-labelledby`** em toda ação sem texto (IconButton), badges de status com texto
  legível (não só cor).
- **Não comunicar só por cor**: delta/positivo/negativo tem ícone + texto além da cor; badge de status
  tem rótulo textual.
- **Tabelas**: `TableHeader` sempre presente; associação header/célula correta.
- **Formulários**: `label` associado (`htmlFor`), erro vinculado ao campo, `aria-invalid` quando útil.
- **Respeitar `prefers-reduced-motion`** em toda microinteração nova.

## Não pode
Introduzir animação sem guarda de motion, remover `aria-*`/`role` existentes, ou baixar contraste
por compactação/estética.

## Checklist
- [ ] Contraste AA claro/escuro em toda tela tocada.
- [ ] Foco visível consistente; skip-link presente.
- [ ] Drawer/dialogs com trap de foco e `Esc`.
- [ ] Nenhuma informação só por cor.
- [ ] `motion-reduce` em toda transição nova.
