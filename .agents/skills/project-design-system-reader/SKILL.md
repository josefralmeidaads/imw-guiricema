---
name: project-design-system-reader
description: Use when the user asks to follow the project's visual standard, when a task involves shadcn-ui, TailwindCSS, lucide-react, internal components, cards, inputs, buttons, tables, badges, or forms, and when it is necessary to discover which existing components should be reused before any implementation.
---

# project-design-system-reader

## Finalidade

Ler e inventariar o design system **real** do projeto antes de qualquer clonagem visual.

Esta Skill **NÃO edita código**. Ela analisa arquivos e responde com padrões encontrados.

---

## Quando usar

- O usuário pede para seguir o padrão visual do projeto.
- O pedido envolve shadcn-ui, TailwindCSS, lucide, componentes internos, cards, inputs, botões, tabelas, badges ou formulários.
- É necessário descobrir quais componentes existentes devem ser reutilizados.

---

## Instruções de execução

1. **Leia** `AGENT.md`, `CLAUDE.md`, `README.md` ou equivalentes antes de qualquer análise.
2. Leia `package.json` para identificar dependências relevantes (shadcn, radix, lucide, tailwind, etc.).
3. Leia `components.json` se existir (configuração shadcn).
4. Explore a estrutura: `src/components`, `src/components/ui`, `src/pages`, `src/app`, `src/routes`.
5. Identifique uso de **shadcn/Radix**: quais primitivos são usados.
6. Identifique uso de **lucide-react**: quais ícones recorrentes aparecem.
7. Identifique **classes Tailwind recorrentes**: cores, radius, spacing, sombra, background.
8. Identifique padrões de **cards** (estrutura, borda, sombra, padding).
9. Identifique padrões de **seções** (headers de página, títulos, subtítulos).
10. Identifique padrões de **botões** primários e secundários.
11. Identifique padrões de **inputs controlados** e labels.
12. Identifique padrões de **tabelas**: headers, rows, hover, paginação.
13. Identifique padrões de **badges** e estados (ativo, inativo, pendente).
14. Identifique padrões de **formulários** e validação (react-hook-form, zod, yup).
15. Responda **apenas com padrões encontrados em arquivos reais**.
16. **Não invente** componente que não existe.
17. **Não edite** arquivos.

---

## Saída esperada

### Componentes internos recomendados
Lista de componentes existentes que devem ser reutilizados, com caminho relativo.

### Padrões shadcn/Radix encontrados
Primitivos identificados: Button, Dialog, Table, Badge, Input, Select, etc.

### Padrões Tailwind encontrados
Classes recorrentes por categoria:
- Cores de fundo e texto
- Border radius
- Spacing (padding/margin)
- Sombra e elevação
- Breakpoints relevantes

### Padrões de cards
Estrutura de card padrão do projeto (JSX schema).

### Padrões de listagem/tabela
Estrutura de tabela ou lista padrão.

### Padrões de formulário
Biblioteca de validação, padrão de field + label + erro.

### Padrões de botões
Variantes encontradas (primary, secondary, ghost, outline, destructive).

### Padrões de ícones lucide
Ícones mais usados, tamanho padrão, classe padrão.

### Cuidados para implementação
- Componentes que NÃO devem ser modificados.
- Padrões que não foram encontrados (escopo ausente).
- Divergências entre `components/ui` e uso real.

---

## Restrições

- **Proibido** editar qualquer arquivo de código.
- **Proibido** instalar dependências.
- **Proibido** inventar padrões não encontrados em arquivo real.
- **Proibido** alterar `components/ui/*`.
- Toda afirmação deve ser rastreável a um arquivo real lido durante a análise.
