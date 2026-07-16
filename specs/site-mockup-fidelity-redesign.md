# Redesign do site público — fidelidade estrita a mockup fornecido

## Status
Em execução — 2026-07-16.

## Contexto e decisão

Supersede `specs/site-redesign-dark-cinematic.md` (Fase 1, autoral) e
`specs/home-premium-redesign.md` (identidade editorial anterior). O usuário
forneceu um mockup HTML autocontido (`index(9).html`, anexado na conversa —
não versionado no repo, referência externa) com CSS/JS completos e pediu
reconstrução do zero de `apps/site` para ficar **estritamente igual** a esse
mockup, usando o prompt mestre de redesign como enquadramento geral, mas
resolvendo qualquer conflito entre "fidelidade ao mockup" e as regras do
prompt mestre a favor do mockup, com a exceção de dados institucionais
genuinamente inexistentes no projeto (ver "Decisões sobre conteúdo real"
abaixo — essas foram perguntadas e resolvidas explicitamente, não
presumidas).

## Alvo visual — paleta exata do mockup

```css
--bg: #050914;
--bg-soft: #0a1021;
--surface: rgba(255,255,255,.07);
--surface-strong: rgba(255,255,255,.11);
--text: #f7f4ec;
--muted: #b6bfd3;
--gold: #f7c96b;
--blue: #7cb7ff;
--line: rgba(255,255,255,.13);
```

Esses valores (do mockup real) prevalecem sobre a paleta "sugerida" do prompt
mestre (`#050b14`/`#f5f8fc`/`#f4c86a`/`#69aef8`...) onde os dois divergem —
a fonte da verdade é o arquivo que o usuário anexou, não a sugestão genérica
do prompt.

Tipografia: Inter (única fonte no mockup, sem serifada dedicada a título —
diferente da direção anterior com Fraunces). Pesos/tamanhos via `clamp()`,
letter-spacing negativo agressivo nos títulos grandes (`-.055em` a `-.075em`)
— característica visual central do mockup, preservar exatamente.

## Estrutura da home (ordem, ver mockup)

1. `header` fixo (logo + nav 5 itens + CTA "Planeje sua visita" + menu mobile)
2. `hero` (partículas canvas, orb com anéis, energia reativa ao mouse, meta row)
3. Carrossel cinematográfico 3D ("Experiência IMW") — 4 slides com copy fixa
4. Cultos (service-grid: card principal + 2 mini-cards)
5. Sobre/essência (split: visual-panel com cruz + copy + citação)
6. Ministérios (grid 3×2, 6 cards)
7. Eventos (lista, dados reais via `/posts?type=event`)
8. Fallbacks de produção (showcase de empty states — ver decisão abaixo)
9. CTA de contato (`cta-panel` + modal com formulário)
10. Footer (4 colunas)

Seções que JÁ existem com dados reais (galeria/`carousel-images-strip`,
notícias/`news-grid`) não estão no mockup mas devem ser preservadas — inserir
no fluxo com o MESMO tratamento visual do mockup (glass card, mesma
tipografia/paleta), posição a critério de quem implementa (sugestão: galeria
logo após o carrossel cinematográfico, notícias entre eventos e fallbacks).

## Decisões sobre conteúdo real (perguntadas ao usuário, resolvidas)

1. **Ministérios** (Crianças/Jovens/Famílias/Louvor/Missões/Voluntariado):
   não existe no domínio (sem entidade/API). Decisão do usuário: usar o
   texto do mockup exatamente como conteúdo real e definitivo — o usuário
   forneceu esse texto deliberadamente, não é invenção da IA.
2. **Formulário de contato ("Planeje sua visita")**: não existe endpoint,
   WhatsApp ou e-mail real no projeto. Decisão do usuário: construir um
   endpoint real (`POST /contact`), armazenando a mensagem para a equipe ver
   no admin — ver `specs/site-contact-form.md`. Nunca fingir sucesso sem uma
   escrita real (viola a regra do prompt mestre "não simular sucesso quando
   a integração falhar").
3. **Links sociais no rodapé** (Instagram/YouTube/WhatsApp): não existem
   valores reais no projeto. Decisão do usuário: manter como placeholder
   visível (mesmo estilo do mockup, `href="#"`), documentado aqui como
   pendência — preencher com URLs reais assim que o usuário as fornecer.
   Não bloqueia o resto do redesign.

## O que é preservado (não muda)

- Rotas/estrutura single-page, contratos de API existentes (`/posts`,
  `/carousel-images`, engagement/comments), entidade `Post` parametrizada
  por `type`.
- Os 4 estados de UI obrigatórios em toda seção com dado assíncrono.
- `prefers-reduced-motion: reduce` em toda animação nova.
- Nenhuma alteração em `apps/admin` além do necessário para a inbox de
  contato (ver spec própria) — sem redesign visual do admin aqui.
- Sem push, sem deploy.

## Fallbacks de produção — vitrine própria + empty states reais

> **Revisado em 2026-07-16** — decisão original abaixo (riscada) foi
> revertida por instrução explícita do usuário: a seção "Fallbacks de
> produção" existe como **vitrine própria e permanente**, idêntica ao
> mockup (`id="empty-states"`, 3 cards estáticos), posicionada logo após
> Eventos — **além** dos empty states reais que já existiam em
> Eventos/Galeria/Notícias (não em vez deles). Implementado em
> `src/features/home/fallback-showcase.tsx` com classes CSS próprias
> (`.showcase-*`, distintas de `.fallback-card`/`.fallback-action` já
> usadas pelos empty states reais) para não colidir com o ajuste visual já
> revisado nesses componentes. O terceiro card ("Enviar pedido de oração")
> abre o `ContactModal` já existente — não existe feature de pedido de
> oração própria no projeto, e essa é a ação real mais próxima disponível
> em vez de um link morto.
>
> ~~O mockup tem uma seção fixa "Fallbacks de produção" com 3 cards
> estáticos demonstrando como ficam os estados vazios/erro (agenda vazia,
> imagem indisponível, sem sermões). Isso é apropriado como peça de design
> system showcase, mas problemático como seção permanente do site real:
> mostraria "Nenhum evento publicado" para um visitante mesmo quando a
> seção de Eventos, duas seções acima, está cheia de eventos reais —
> confuso e não condiz com "site real pronto para produção" (critério do
> próprio prompt mestre).~~
>
> ~~Decisão de implementação (não é conflito que precise de pergunta — é
> uma aplicação direta da regra "site real" do prompt mestre): os 2
> primeiros cards (agenda vazia, imagem indisponível) tornam-se os empty
> states de verdade das seções Eventos/Galeria quando não há dados... O
> terceiro card ("sermões") não é implementado.~~

## Critérios de aceite

1. Fidelidade visual estrita ao mockup fornecido (cores, estrutura,
   tipografia, efeitos, copy institucional aprovada).
2. Dados reais (eventos, galeria, notícias, engagement) continuam
   funcionando exatamente como hoje, só com o novo visual.
3. Formulário de contato funciona de verdade (grava no banco, notifica
   equipe), sem fingir sucesso.
4. Acessibilidade: navegação por teclado, foco visível, `prefers-reduced-
   motion`, sem overflow horizontal, contraste adequado.
5. Lint, typecheck, build passam.
6. Login/cadastro (`apps/admin`) e demais apps intocados.
