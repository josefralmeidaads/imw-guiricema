/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
  // `class` (não o default `media`) — o site nunca adiciona `.dark` a lugar
  // nenhum, então os utilitários `dark:` pontuais que @imw/ui-kit carrega
  // (EmptyState/ErrorFallback/Skeleton, ver packages/ui-kit/CLAUDE.md) NUNCA
  // disparam aqui — sem isso, o Tailwind cairia no default `media` e passaria
  // a resolver esses `dark:` com base no `prefers-color-scheme` do SO do
  // visitante, fora do controle da paleta nova (ex.: ErrorFallback trocaria
  // `text-terracotta` por `dark:text-red-400` pra qualquer visitante com o
  // SO em dark mode — inconsistente com o restante da página).
  darkMode: 'class',
  // O plugin `container` nativo do Tailwind gera `.container{max-width:...}`
  // responsivo (640/768/1024/1280/1536px) que colidiria com o `.container`
  // hand-rolled desta folha (`width:var(--container)`, ver src/index.css —
  // porta `:root{--container:min(1180px, calc(100% - 40px))}` do mockup) —
  // como as duas regras não mexem na mesma propriedade (uma seta
  // `max-width`, a outra `width`), a cascata NÃO resolve o conflito sozinha,
  // e o `max-width` nativo continuaria capando a largura em telas
  // intermediárias (ex.: 1024px em vez dos 1180px pretendidos). Desligado
  // aqui pra `.container` ter uma única fonte de verdade.
  corePlugins: {
    container: false,
  },
  theme: {
    extend: {
      colors: {
        // Paleta exata do mockup fornecido pelo usuário (ver
        // specs/site-mockup-fidelity-redesign.md — "Alvo visual") — fonte da
        // verdade sobre a paleta "sugerida" genérica de qualquer prompt de
        // redesign. `bg`/`bg-soft`/`blue`/`surface-strong` são tokens NOVOS
        // (não fazem parte do vocabulário compartilhado com @imw/ui-kit,
        // ver packages/ui-kit/CLAUDE.md); os demais reaproveitam nomes já
        // consumidos pelos componentes do ui-kit, com valores recalibrados
        // para o novo fundo escuro:
        //  - `ink`   -> --text (#f7f4ec) — texto principal, agora claro.
        //  - `gold`  -> --gold (#f7c96b) — igual ao mockup.
        //  - `muted` -> --muted (#b6bfd3) — texto secundário.
        //  - `surface`/`border` -> --surface / --line — fundo e borda "glass".
        //  - `subtle` -> hover state um pouco mais forte que `surface`.
        //  - `terracotta`/`parchment`/`sage` -> o mockup não usa essas cores;
        //    recalibradas apenas o suficiente para permanecerem legíveis nos
        //    componentes do ui-kit que ainda dependem delas (ErrorFallback,
        //    Badge, Button variant="secondary") — ver relatório da tarefa.
        bg: '#050914',
        'bg-soft': '#0a1021',
        ink: '#f7f4ec',
        // Texto quase preto para cima de fundo dourado/claro — mesmo valor
        // hardcoded que o próprio mockup usa em `.button.primary{color:#16110a}`.
        // Reaproveita o nome de token `parchment` já compartilhado com o
        // ui-kit (Badge/Button variant="secondary" também usam esse par
        // "texto escuro sobre chip claro"), em vez de inventar um token novo.
        parchment: '#16110a',
        gold: '#f7c96b',
        blue: '#7cb7ff',
        muted: '#b6bfd3',
        surface: 'rgba(255, 255, 255, 0.07)',
        'surface-strong': 'rgba(255, 255, 255, 0.11)',
        border: 'rgba(255, 255, 255, 0.13)',
        subtle: 'rgba(255, 255, 255, 0.1)',
        // Acento de alerta/erro — não existe no mockup (que não tem estado
        // de erro), recalibrado claro o bastante pra ler bem sobre --bg.
        terracotta: '#f0895a',
        sage: '#8fd0a0',
        // `ring` — token que o `Button`/`Combobox` de @imw/ui-kit consome via
        // `focus-visible:ring-ring` (introduzido na migração shadcn do
        // admin, ver specs/admin-native-controls-to-shadcn.md). Nunca fazia
        // parte do vocabulário original deste app (só ink/gold/terracotta
        // etc., ver comentário acima) — sem essa entrada, Tailwind não gera
        // `.focus-visible\:ring-ring` (não há erro de build, só ausência
        // silenciosa da classe) e o anel de foco de todo `<Button>` cai pro
        // azul padrão do preflight do Tailwind (`rgb(59 130 246 / .5)`),
        // destoando da paleta. Reaproveita `gold`, mesma cor já usada
        // manualmente nos poucos focus rings hand-rolled desta página (ex.:
        // `.scroll-cue` em hero.tsx, link "Enviar mensagem" em
        // site-footer.tsx).
        ring: '#f7c96b',
      },
      fontFamily: {
        // O mockup usa só Inter, inclusive nos títulos grandes (sem serifada
        // dedicada — diferente da direção editorial anterior com Fraunces,
        // ver specs/site-mockup-fidelity-redesign.md). `display` aponta pra
        // Inter também, pra qualquer componente do ui-kit que ainda usa
        // `font-display` (CardTitle, DialogTitle, SheetTitle) render
        // consistente em vez de cair pro fallback `serif`.
        display: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'monospace'],
      },
      // Animação de entrada/saída do `Dialog`/`Sheet` de @imw/ui-kit — o
      // ui-kit não tem build/config Tailwind próprio, cada app declara as
      // keyframes que consome (ver packages/ui-kit/CLAUDE.md).
      keyframes: {
        'overlay-show': { from: { opacity: '0' }, to: { opacity: '1' } },
        'overlay-hide': { from: { opacity: '1' }, to: { opacity: '0' } },
        'dialog-show': {
          from: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.96)' },
          to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
        },
        'dialog-hide': {
          from: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
          to: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.96)' },
        },
        'sheet-slide-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'sheet-slide-out': { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(100%)' } },
      },
      animation: {
        'overlay-show': 'overlay-show 150ms ease-out',
        'overlay-hide': 'overlay-hide 150ms ease-in',
        'dialog-show': 'dialog-show 150ms ease-out',
        'dialog-hide': 'dialog-hide 150ms ease-in',
        'sheet-slide-in': 'sheet-slide-in 250ms ease-out',
        'sheet-slide-out': 'sheet-slide-out 200ms ease-in',
      },
    },
  },
  plugins: [],
}
