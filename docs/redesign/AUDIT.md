# Auditoria — Redesign do site público

Auditoria completa (stack, estrutura, dados reais disponíveis vs. inexistentes,
componentes, hooks, contratos de API) foi conduzida no início da tarefa e está
registrada em `specs/site-mockup-fidelity-redesign.md` e `specs/site-contact-form.md`
em vez de duplicada aqui. Resumo dos achados principais:

## Stack real confirmada
React 18 + TypeScript estrito + Vite + Tailwind CSS + `@imw/ui-kit` (Radix por
baixo) + Zustand + Axios. Sem shadcn/ui CLI formal (componentes hand-rolled em
`packages/ui-kit`), sem Embla Carousel instalado — carrossel construído à mão,
igual ao mockup fornecido (zero dependências novas).

## Dados reais disponíveis (não inventados)
- `/posts?type=event` — eventos reais (usado na seção Eventos).
- `/posts?type=news` — notícias reais (seção Notícias, não existe no mockup,
  preservada).
- `/carousel-images` — galeria real (seção Galeria, não existe no mockup,
  preservada).
- Curtidas/comentários públicos (`/posts/:id/engagement`, `/posts/:id/comments`).
- Horários reais conhecidos: Domingo 19h (culto), Sexta 9h (Escola Bíblica).

## Dados institucionais **inexistentes** no projeto (levantado e confirmado com o usuário)
- Endereço completo, telefone, e-mail de contato, links reais de redes sociais.
- Entidade de "ministérios" (não existe no domínio — child/youth/family/worship/
  missions/volunteering são conceitos de UI, não dados de banco).
- Entidade de "sermões/mensagens".
- Endpoint de contato/pedido de oração (não existia antes desta tarefa).

Decisões sobre cada um desses gaps foram levadas ao usuário explicitamente —
ver `specs/site-mockup-fidelity-redesign.md`, seção "Decisões sobre conteúdo real".

## Páginas privadas (login/cadastro)
Vivem em `apps/admin`, app inteiramente separado sem toggle de tema aplicável
ao site público — **não tocadas** nesta tarefa.
