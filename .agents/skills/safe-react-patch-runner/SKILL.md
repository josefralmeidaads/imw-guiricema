---
name: safe-react-patch-runner
description: Use when the user asks to implement a feature, change a screen, component, route, form, listing, or integration in a React project, especially when multiple files are involved and there is risk of breaking existing behavior or violating repository patterns.
---

# safe-react-patch-runner

## Finalidade

Aplicar alterações em projetos React com **segurança**, **escopo mínimo**, leitura prévia do repositório e validação final.

Esta Skill **PODE editar código**, mas deve ser conservadora.

---

## Quando usar

- O usuário pede implementação em React.
- O usuário pede alteração em tela, componente, rota, fluxo, formulário, listagem ou integração.
- O pedido envolve múltiplos arquivos com risco de quebrar o projeto.
- É necessário garantir que a alteração respeite os padrões do repositório.

---

## Fluxo de execução

### Fase 1 — Entendimento e contexto

1. **Leia** `AGENT.md`, `CLAUDE.md`, `README.md`, `CONTRIBUTING.md` ou equivalentes — **obrigatório antes de qualquer edição**.
2. Leia `package.json`: framework, linguagem (TS/TSX/JS/JSX), scripts disponíveis.
3. Identifique o framework: Vite, Next.js, CRA ou outro.
4. Identifique a estrutura de rotas: React Router, TanStack Router, file-based routing.
5. Mapeie os arquivos relevantes para o pedido.
6. Identifique componentes existentes que devem ser reutilizados.

### Fase 2 — Planejamento

7. Liste o **escopo permitido**: quais arquivos podem ser tocados.
8. Liste o **escopo proibido**: quais arquivos NÃO devem ser tocados.
9. Elabore um plano curto (máximo 10 passos).
10. Confirme o plano com o usuário antes de editar, se o escopo for amplo.

### Fase 3 — Aplicação do patch

11. Aplique **alterações mínimas e localizadas**.
12. **Não refatore** fora do escopo da task.
13. **Não renomeie** arquivos sem necessidade explícita.
14. **Não altere** configuração global sem necessidade.
15. **Não altere** scripts sem autorização explícita.
16. **Não altere** assets pesados.
17. **Não remova** testes existentes.
18. **Não mascare** erro de teste.
19. **Não altere** `components/ui/*` sem autorização explícita.

### Fase 4 — Validação

20. Após editar, execute validações disponíveis no projeto (em ordem de preferência):
    - `tsc --noEmit` (typecheck)
    - `eslint` ou `yarn lint`
    - `yarn test` (testes unitários relacionados)
    - `yarn build`
21. Se algum comando falhar por problema **anterior não relacionado** à task, reporte claramente sem tentar corrigir.
22. Corrija apenas falhas **causadas pelo patch atual**.

### Fase 5 — Relatório final

23. Reporte resultado completo.
24. Mostre como validar manualmente no browser se aplicável.

---

## Saída esperada

### Resumo do que foi feito
Descrição objetiva das alterações.

### Arquivos alterados
Lista com caminho relativo de cada arquivo modificado/criado.

### Comandos rodados
Lista de comandos executados e seus resultados resumidos.

### Resultado dos comandos
- typecheck: passou / falhou (com erro se falhou)
- lint: passou / falhou
- testes: X passou, Y falhou
- build: passou / falhou

### Pendências ou riscos
O que ficou fora do escopo ou pode precisar de atenção posterior.

### Como validar manualmente
Rota, fluxo ou interação para o usuário verificar no browser.

---

## Restrições

- **Proibido** editar antes de ler `AGENT.md` e arquivos de contexto do repo.
- **Proibido** refatorar fora do escopo.
- **Proibido** alterar `package.json`, `vite.config.ts`, `playwright.config.ts` sem necessidade explícita.
- **Proibido** alterar `components/ui/*` sem autorização explícita.
- **Proibido** sobrescrever componentes internos existentes.
- **Proibido** remover testes existentes.
- **Proibido** instalar dependências sem verificar se já existem e sem justificar.
