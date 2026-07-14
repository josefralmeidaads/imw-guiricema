/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1B2540',
        'ink-soft': '#2C3A5E',
        gold: '#D9A441',
        parchment: '#F7F1E3',
        terracotta: '#B5562F',
        sage: '#6B8F71',
        // Resolução própria do site para os tokens neutros usados por
        // @imw/ui-kit (Card, Input, Select, Textarea, Dropzone, Badge) —
        // apps/admin resolve os mesmos nomes via CSS variables que trocam
        // sob `.dark`; o site não tem toggle de tema, então são valores fixos
        // calibrados sobre `ink` (#1B2540) e o fundo pergaminho, mesmo
        // raciocínio já usado para ink/gold/terracotta acima (cada app define
        // o próprio valor do token compartilhado — ver packages/ui-kit/CLAUDE.md).
        surface: 'rgb(255 255 255 / <alpha-value>)',
        border: 'rgb(216 219 226 / <alpha-value>)',
        muted: 'rgb(118 124 140 / <alpha-value>)',
        subtle: 'rgb(244 244 245 / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        sans: ['"Inter"', 'sans-serif'],
        mono: ['"Space Mono"', 'monospace'],
      },
      // Animação de entrada/saída do `Dialog` novo de @imw/ui-kit (modal de
      // curtir/comentar, ver specs/post-engagement-site-ui.md). O ui-kit não
      // tem build/config Tailwind próprio, então cada app que usa o
      // componente declara as keyframes que precisa (mesmo raciocínio já
      // documentado em packages/ui-kit/CLAUDE.md para as cores). Chaveadas
      // pelo atributo `data-state` que o Radix já expõe. Espelha
      // apps/admin/tailwind.config.js (mesmos nomes/timings).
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
      },
      animation: {
        'overlay-show': 'overlay-show 150ms ease-out',
        'overlay-hide': 'overlay-hide 150ms ease-in',
        'dialog-show': 'dialog-show 150ms ease-out',
        'dialog-hide': 'dialog-hide 150ms ease-in',
      },
    },
  },
  plugins: [],
}
