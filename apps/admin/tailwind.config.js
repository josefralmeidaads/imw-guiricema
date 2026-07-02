/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui-kit/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta neutra do dashboard (ver docs/admin-conteudo-imw.html) — o admin
        // é um painel de gestão, não a vitrine pública, então NÃO reaproveita a
        // paleta "igreja" (dourado/pergaminho) do apps/site.
        bg: '#FAFAFA',
        surface: '#FFFFFF',
        border: '#E4E4E7',
        muted: '#71717A',
        subtle: '#F4F4F5',
        success: '#16A34A',
        warning: '#D97706',
        danger: '#DC2626',
        // O @imw/ui-kit é compartilhado entre site e admin: seus componentes
        // (Button, Badge, Card, Skeleton, EmptyState, ErrorFallback) referenciam
        // as classes `ink`/`gold`/`terracotta`/`parchment`/`sage` no CSS deles.
        // Cada app define os PRÓPRIOS valores para esses tokens (é assim que o
        // mesmo componente rende com identidade visual diferente por app) — aqui
        // eles apontam para a paleta neutra do admin em vez da paleta do site.
        ink: '#18181B', // texto principal — mesmo valor de --ink no mockup de referência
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
    },
  },
  plugins: [],
}
