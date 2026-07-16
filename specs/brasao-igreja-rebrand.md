# specs/brasao-igreja-rebrand.md — Brasão oficial da igreja (logo/favicon)

## Contexto
O usuário forneceu o brasão oficial (marca registrada) da 1ª Igreja Wesleyana de Guiricema em dois
arquivos: `imw-simbolo-polido.svg` (vetor, `viewBox="0 0 1254 1254"`, `fill="currentColor"`, 3 paths
formando um coração estilizado) e `imw-simbolo-polido-4k.png` (raster 4096×4096, mesmo desenho). Até
aqui, `apps/site` e `apps/admin` usavam um ícone genérico de "+" (cruz) desenhado à mão como
placeholder de logo — nunca foi o brasão real.

## Escopo
1. **`apps/site`** — `site-header.tsx` e `site-footer.tsx`: substituir o path do ícone genérico pelo
   brasão real, mantendo o container `.logo-mark` (caixa 46px, gradiente, borda, sombra) e o
   tratamento de preenchimento em gradiente já existentes — só a forma do ícone muda. A legenda
   (`<small>`) abaixo de "IMW Guiricema" muda de "Uma igreja para pertencer" para **"A igreja Viva"**
   (exemplo fornecido pelo usuário). O nome "IMW Guiricema" **não muda**.
2. **`apps/admin`** — `dashboard-layout.tsx`: o cabeçalho da sidebar hoje é só texto (sem ícone).
   Adicionar o mesmo brasão como ícone ao lado de "IMW Guiricema", usando os tokens do admin (não os
   valores fixos do site), para padronizar a marca entre os dois apps.
3. **Favicon** — `favicon.svg` (vetor, ambos os apps) + `apple-touch-icon.png` (raster 4k, ambos os
   apps), já copiados para `apps/site/public/` e `apps/admin/public/`. Adicionar `<link rel="icon">`
   e `<link rel="apple-touch-icon">` em ambos os `index.html`.

## Login e cadastro — exceção explícita à trava de auth (2026-07-16)
O usuário pediu explicitamente, em mensagem separada, para adicionar o brasão também em
`login-page.tsx` e `register-page.tsx`. Isso é uma exceção pontual e deliberada à
`specs/auth-visual-lock.md` (regra de zero diff visual), não uma revogação da trava — o restante das
telas de auth (cores, layout, vídeo de fundo, campos, botões) continua intocado. Implementação:
`apps/admin/src/modules/auth/components/church-crest-icon.tsx` (componente `ChurchCrestIcon`, os
mesmos 3 paths do brasão) importado em `login-page.tsx` e `register-page.tsx`, renderizado dentro do
`AuthCardHeader` acima do título existente ("IMW Guiricema" / "Criar conta"), num container
`border-white/10 bg-white/5` consistente com os demais elementos glass já usados nessas telas
(ex.: o toggle "Entrar/Cadastre-se"). `pending-approval-page.tsx` **não** foi tocada — não foi pedida
e é a tela de auth mais sensível a mudança de token (ver `specs/auth-visual-lock.md`, Lista A).

## Fora de escopo
- `apps/admin/src/modules/auth/pending-approval-page.tsx` — trava visual mantida (não pedida).
- Hero/copy institucional do site (parágrafo da seção inicial) — não é a legenda do logo, não muda.

## Nota sobre o PNG 4k
Sem ferramenta de redimensionamento de imagem disponível no ambiente (sem ImageMagick/PIL/sharp no
projeto) — o PNG 4096×4096 (585 KB) é usado como `apple-touch-icon` sem redução de tamanho. O
`favicon.svg` (vetor, 27 KB) cobre a maioria dos navegadores modernos como ícone principal. Se o
usuário quiser variantes redimensionadas (32/180/512px), isso pede uma dependência de processamento
de imagem nova — decisão separada.
