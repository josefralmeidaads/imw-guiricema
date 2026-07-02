---
name: brand-centralizer
description: use when the project needs a single source of truth for brand logo assets — creates or updates src/assets/brand.ts so changing one file path updates every component that uses that logo throughout the project, without touching JSX or layout properties.
---

# Brand Centralizer

## Regra principal

Use esta skill para criar ou manter o arquivo `src/assets/brand.ts` — o **único ponto de controle de logos do projeto**.

Depois que o padrão está em vigor, para trocar um logo em todo o portal basta:
1. Colocar o novo arquivo em `src/assets/` (qualquer subpasta)
2. Alterar o caminho no import correspondente em `brand.ts`
3. Pronto — todos os componentes refletem a mudança automaticamente

## Gatilhos de ativação

Esta skill é ativada quando o usuário usar frases como:

- "centralize as logos do projeto"
- "crie um ponto central para os logos"
- "quero trocar a logo em um lugar só e refletir para o projeto"
- "configure o brand.ts"
- "$brand-centralizer"

---

## Fase 1 — Diagnóstico

Verifique se `src/assets/brand.ts` já existe no projeto:

- **Se não existe**: criar do zero (Fase 2 completa)
- **Se existe e está incompleto**: adicionar os exports faltantes (Fase 2 parcial)
- **Se existe e está completo**: apenas documentar o estado atual

---

## Fase 2 — Criação ou atualização do brand.ts

### 2.1 — Varredura de assets de logo usados no projeto

Busque em todos os arquivos `.tsx`, `.ts` por imports diretos de imagens de logo/marca:

```
import X from '@/assets/login/...'
import X from '@/assets/icons_banks/...'
import X from '@/assets/...'
```

Filtre apenas imports que são de imagens usadas como brand/logo (SVG, PNG, WebP de logo). Ignore ícones de banco de terceiros (santander, itau, etc.) — estes ficam na importação direta por serem assets de parceiros externos.

Agrupe por variante:
- `principal` — logo horizontal completo usado em headers e login
- `reduzido` — logo compacto/mark usado em sidebar ou mobile
- `icone` — variantes de ícone quadrado, se houver

### 2.2 — Criar src/assets/brand.ts

```ts
// Para trocar um logo em todo o portal: substitua o arquivo no import abaixo.
// Nenhum outro arquivo precisa ser alterado — todos os componentes importam daqui.

import logoDiretoPrincipal from '@/assets/login/logo_direto_para-voce_principal.svg'
import logoDiretoReduzido from '@/assets/login/logo_direto_reduzido_para voce_principal.svg'

export { logoDiretoPrincipal, logoDiretoReduzido }
```

Adapte os nomes e paths conforme os assets encontrados no projeto.

### 2.3 — Atualizar todos os imports para usar brand.ts

Para cada arquivo que importa diretamente um asset de logo de marca:

**Antes:**
```ts
import logoDireto from '@/assets/login/logo_direto_para-voce_principal.svg'
```

**Depois:**
```ts
import { logoDiretoPrincipal as logoDireto } from '@/assets/brand'
```

Regras obrigatórias:
- Preserve o nome da variável local com `as` — não altere o JSX
- Não altere `className`, `width`, `height`, `style`, `alt` nas tags `<img>`
- Não migre ícones de bancos/parceiros externos (bari, bradesco, itau, etc.) — estes são assets de terceiros e ficam no import direto

---

## Fase 3 — Validação

Após criar/atualizar:

1. `npm run typecheck` ou `tsc --noEmit`
2. `npm run build`
3. Confirme que nenhum componente ficou com import direto de asset de logo de marca

---

## Como usar após configurado (sem AI)

Para trocar o logo principal em todo o portal:

```
1. Coloque o novo arquivo em src/assets/login/ (ou outra pasta)
2. Abra src/assets/brand.ts
3. Altere o caminho no import correspondente:
   import logoDiretoPrincipal from '@/assets/login/NOVO_ARQUIVO.svg'
4. Salve — todos os headers, cards e páginas usarão o novo logo
```

---

## Resposta final obrigatória

1. **Tipo de patch**: `internal-refactor-safe`
2. **Objetivo**: centralizar assets de logo em brand.ts
3. **Arquivo central criado/atualizado**: `src/assets/brand.ts`
4. **Exports configurados**: lista de variantes (principal, reduzido, etc.)
5. **Arquivos migrados**: lista de componentes atualizados
6. **Assets de terceiros não migrados** (intencional): lista
7. **Validações executadas**
8. **Garantia visual**: `Nenhum aspecto de webdesign, layout, UI/UX ou design visual foi alterado.`
