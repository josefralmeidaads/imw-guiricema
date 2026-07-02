---
name: ui-ux-task-planner
description: Use when the user asks to clone a screen, replicate a visual pattern, match another screen's look, or when a task mixes UI/UX, routes, labels, cards, tables, forms, and tests and needs to be organized into a clear, safe, executable plan before any implementation.
---

# ui-ux-task-planner

## Finalidade

Transformar pedidos brutos de UI/UX em uma task clara, segura e executável **antes** da implementação.

Esta Skill **NÃO edita código**. Ela produz plano, checklist e critérios de aceite.

---

## Quando usar

- O usuário pede para clonar UI/UX de outra tela.
- Existem prints, rotas de referência, telas alvo ou termos como "igual à tela X", "mesmo padrão visual".
- O pedido cita shadcn, Tailwind, lucide, componentes do projeto.
- O pedido mistura UI, rotas, textos, labels, cards, tabelas, forms e testes e precisa ser organizado.

---

## Instruções de execução

1. **Leia** `AGENT.md`, `CLAUDE.md`, `README.md` ou equivalentes antes de qualquer análise.
2. Identifique a **tela alvo** (rota, arquivo, nome).
3. Identifique a **tela de referência** (rota, arquivo, print citado).
4. Liste os **prints** mencionados pelo usuário.
5. Mapeie as **rotas envolvidas**.
6. Liste títulos, subtítulos, labels, botões e textos que devem mudar.
7. **Separe** requisitos visuais de requisitos funcionais.
8. **Separe** "deve alterar" de "não deve alterar".
9. Crie **checklist de UI/UX**.
10. Crie **checklist de testes** (unitários, snapshots, E2E).
11. Crie **critérios de aceite** mensuráveis.
12. **Alerte** quando faltar print, rota, componente ou escopo.
13. **Não proponha** alteração em scripts globais se a task for apenas visual.
14. **Não crie código** diretamente.

---

## Saída esperada

Estruture a resposta nas seguintes seções:

### Resumo da task
Descrição objetiva do que foi pedido.

### Escopo permitido
O que pode ser alterado sem risco.

### Rotas e telas
Lista de rotas e arquivos de página envolvidos.

### Referências visuais
Tela de referência, prints citados, URL ou arquivo de origem.

### Componentes/padrões a inspecionar
Quais componentes devem ser lidos antes de implementar (use `project-design-system-reader` se necessário).

### Alterações UI/UX
Lista detalhada de mudanças visuais necessárias.

### Alterações funcionais
Lista de mudanças em lógica, dados, rotas ou integrações.

### Testes necessários
- Unitários: quais componentes
- Snapshots: quais telas/componentes
- E2E: quais fluxos

### Critérios de aceite
Lista de verificações binárias (passa/não passa) para considerar a task concluída.

### Riscos e cuidados
- Componentes internos que não devem ser tocados.
- Configs globais que não devem mudar.
- Dependências que podem ser afetadas.
- Alertas sobre escopo incompleto.

---

## Restrições

- **Proibido** editar qualquer arquivo de código.
- **Proibido** instalar dependências.
- **Proibido** alterar `package.json`, `vite.config.ts`, `playwright.config.ts` ou configs globais.
- **Proibido** alterar `components/ui/*` sem autorização explícita.
- **Proibido** sobrescrever componentes internos existentes.
