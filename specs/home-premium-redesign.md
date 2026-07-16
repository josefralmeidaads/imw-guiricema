# Spec — Redesign Premium da Home Pública

## Status
**SUPERSEDIDO em 2026-07-16** — ver `specs/site-mockup-fidelity-redesign.md`.
A identidade editorial clara (pergaminho/ink/gold/terracota/sage) descrita
aqui deixou de ser o alvo visual do site por decisão explícita do usuário
(dark cinematic, depois refinado para fidelidade estrita a um mockup
fornecido). Mantido só como registro histórico da rodada anterior.

**Implementado e validado por typecheck/lint/build** (na época, com a
identidade editorial ainda vigente). Executado pelo
`site-design-specialist`: Hero (headline reforçada, vitral com gomos radiais
preenchidos, CTA com ícone, indicador de scroll acessível, textura sutil),
Eventos (próximo evento em destaque calculado client-side sobre os dados já
carregados, carousel 3D restrito ao restante), Notícias (grid editorial com
primeira matéria em destaque + placeholder de arco/vitral em vez de gradiente
vazio), Galeria (cards maiores, overlay em gradiente, hover de escala,
empty state com moldura). Nenhum contrato/API/rota alterado — só apresentação
sobre `Post`/`CarouselImageResponse` já existentes. Pendência: revisão visual
manual em desktop/mobile (360px) — não coberta por Playwright nesta rodada.

## Objetivo

Melhorar muito o design da página principal pública da IMW Guiricema, mantendo a identidade cristã, comunitária e institucional.

## Direção visual

A home deve parecer:

- premium;
- acolhedora;
- editorial;
- moderna;
- institucional;
- espiritual sem exageros visuais.

Não deve parecer:

- SaaS genérico;
- dashboard;
- template comum;
- página fria/corporativa.

## Identidade

Manter:

- azul crepúsculo;
- dourado vela;
- pergaminho;
- terracota;
- verde musgo;
- arco/vitral;
- tipografia editorial.

## Escopo permitido

Pode alterar:

- componentes da home pública;
- seções visuais;
- CSS da home;
- tokens visuais do site, se necessário;
- cards;
- hero;
- galeria;
- eventos;
- notícias;
- responsividade.

Não pode alterar:

- endpoints;
- API;
- contratos;
- admin;
- autenticação;
- schemas;
- regras de publicação.

## Melhorias esperadas

### Hero

- headline mais forte;
- composição mais impactante;
- CTA com melhor presença;
- vitral/arco mais integrado;
- fundo com textura ou gradiente sutil;
- melhor equilíbrio visual em desktop e mobile.

### Galeria

- sair da aparência simples de lista horizontal;
- cards maiores e mais bonitos;
- overlay legível;
- bordas e sombras refinadas;
- movimento sutil no hover;
- estado vazio elegante.

### Eventos

- destacar próximo evento;
- cards com data forte;
- local com ícone discreto;
- melhor hierarquia;
- carousel ou grid mais elegante.

### Notícias

- grid editorial;
- primeira notícia em destaque maior;
- cards com imagem ou placeholder visual premium;
- título e descrição com boa leitura;
- hover refinado.

### Acessibilidade

- contraste adequado;
- navegação por teclado;
- foco visível;
- respeitar `prefers-reduced-motion`;
- sem overflow horizontal.

## Critérios de aceite

1. Home visualmente superior ao estado atual.
2. Responsiva.
3. Sem quebrar dados reais.
4. Sem alterar contratos.
5. Build passa.
6. Código simples e sustentável.

## Rodada anterior (para contexto, não repetir)
Auditoria + polish direcionado já entregue antes desta spec: `arch-divider.tsx`
reescrito (crista de arcos em vez de onda genérica, prop `tone` reutilizável),
`marquee.tsx` com ícone semântico por item, ritmo vertical (`py-[5.5rem]`)
alinhado entre `carousel-images-strip`/`events-carousel`/`news-grid`, rodapé
reestruturado com tokens da paleta. Esta rodada constrói em cima disso, não
substitui.
