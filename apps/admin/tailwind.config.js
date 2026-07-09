/** @type {import('tailwindcss').Config} */
module.exports = {
  // 'class' em vez do default 'media': dark só ativa quando o usuário escolhe
  // explicitamente pelo toggle (ver src/store/theme.store.ts), nunca sozinho
  // via `prefers-color-scheme` do SO (ver specs/admin-theme-toggle-sidebar.md).
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta neutra do dashboard (ver docs/admin-conteudo-imw.html) — o admin
        // é um painel de gestão, não a vitrine pública, então NÃO reaproveita a
        // paleta "igreja" (dourado/pergaminho) do apps/site.
        //
        // bg/surface/border/muted/subtle/success/warning/danger/info/ink
        // resolvem para CSS variables (ver src/index.css) que trocam de valor
        // sob `.dark` — assim qualquer tela que use esses tokens já herda o
        // tema ativo automaticamente, sem precisar de `dark:` manual por
        // componente (causa raiz do bug descrito em
        // specs/admin-theme-toggle-sidebar.md, seção "Abertos/pendências":
        // várias telas não ganharam `dark:` na primeira rodada).
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        subtle: 'rgb(var(--subtle) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        // Badge de tipo "Evento" (ver docs/admin-conteudo-imw.html,
        // .badge-event) — não existia token azul no admin até o módulo de
        // conteúdo precisar dele.
        danger: 'rgb(var(--danger) / <alpha-value>)',
        info: 'rgb(var(--info) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)', // texto principal
        // O @imw/ui-kit é compartilhado entre site e admin: seus componentes
        // (Button, Badge, Card, Skeleton, EmptyState, ErrorFallback) referenciam
        // as classes `ink`/`gold`/`terracotta`/`parchment`/`sage` no CSS deles.
        // Cada app define os PRÓPRIOS valores para esses tokens (é assim que o
        // mesmo componente rende com identidade visual diferente por app) — aqui
        // eles apontam para a paleta neutra do admin em vez da paleta do site.
        // gold/terracotta/parchment/sage continuam fixos (hex): só aparecem no
        // Button das telas de auth (login/cadastro), que têm tema escuro fixo
        // por design e não reagem ao toggle global — ver apps/admin/CLAUDE.md.
        gold: '#D97706', // usado por Button variant="primary" (ex.: ações secundárias de destaque)
        terracotta: '#18181B', // usado por Button variant="secondary" — é o CTA "escuro" do mockup (bg-ink/texto branco)
        parchment: '#FFFFFF', // texto claro sobre fundo escuro (Button secondary/ghost)
        sage: '#16A34A', // reaproveita a cor de sucesso em Badge variant="sage"
      },
      fontFamily: {
        // Admin usa só Inter — Fraunces/Space Mono são exclusivos da identidade
        // visual do site público (ver apps/site/tailwind.config.js).
        sans: ['"Inter"', 'sans-serif'],
        display: ['"Inter"', 'sans-serif'],
        mono: ['"Inter"', 'sans-serif'],
      },
      // Animações de entrada/saída dos primitivos Radix novos do @imw/ui-kit
      // (Sheet, AlertDialog, Toast — ver Select/Tabs que não precisam de
      // keyframe próprio). O ui-kit não tem build/config Tailwind próprio,
      // então cada app que usa esses componentes declara as keyframes que
      // precisa (mesmo raciocínio já usado para as cores ink/gold/terracotta
      // acima). Chaveadas pelo atributo `data-state` que o Radix já expõe.
      keyframes: {
        'overlay-show': { from: { opacity: '0' }, to: { opacity: '1' } },
        'overlay-hide': { from: { opacity: '1' }, to: { opacity: '0' } },
        'sheet-slide-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'sheet-slide-out': { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(100%)' } },
        'dialog-show': {
          from: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.96)' },
          to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
        },
        'dialog-hide': {
          from: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
          to: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.96)' },
        },
        'toast-slide-in': { from: { transform: 'translateX(calc(100% + 1rem))' }, to: { transform: 'translateX(0)' } },
        'toast-hide': { from: { opacity: '1' }, to: { opacity: '0' } },
      },
      animation: {
        'overlay-show': 'overlay-show 150ms ease-out',
        'overlay-hide': 'overlay-hide 150ms ease-in',
        'sheet-slide-in': 'sheet-slide-in 300ms cubic-bezier(0.16,1,0.3,1)',
        'sheet-slide-out': 'sheet-slide-out 200ms ease-in',
        'dialog-show': 'dialog-show 150ms ease-out',
        'dialog-hide': 'dialog-hide 150ms ease-in',
        'toast-slide-in': 'toast-slide-in 200ms ease-out',
        'toast-hide': 'toast-hide 150ms ease-in',
      },
    },
  },
  plugins: [],
}
