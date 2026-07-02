---
name: asset-swap-runner
description: use when the user provides 2 image prints (old asset + new asset) and asks to find all usages of the old asset in the project and replace with the new one, preserving every layout property (className, width, height, style, alt) exactly as found.
---

# Asset Swap Runner

## Regra principal

Use esta skill quando o usuário fornecer **2 prints/imagens** — o primeiro mostrando o asset antigo, o segundo mostrando o asset novo — e pedir para localizar todos os locais onde o asset antigo aparece e substituir pelo novo **sem quebrar o layout**.

A substituição preserva TODAS as propriedades de layout da tag/referência original. Nunca altere `className`, `width`, `height`, `style`, `alt`, `objectFit`, `fill`, `priority` ou qualquer outra prop. Somente o `src` / caminho do arquivo é trocado.

## Gatilhos de ativação

Esta skill é ativada quando o usuário usar frases como:

- "substitua a logo antiga pela nova" + 2 prints
- "substitua a imagem antiga pela nova" + 2 prints
- "verifique em quais locais está aparecendo a [asset] antiga e altere para a nova" + 2 prints
- "troque a [logo/ícone/imagem] antiga pela [nova/atual]" + 2 prints
- "verificar em quais locais do portal ainda está aparecendo a logo antiga e alterar para a nova logo"
- "$asset-swap-runner"

Quando ativada, executar obrigatoriamente as **Fases 1, 2 e 3** antes de qualquer edição.

---

## Fase 1 — Análise visual dos 2 prints

Analise os 2 prints fornecidos e extraia:

**Do print antigo (asset a ser substituído):**
1. Nome ou texto visível no asset (ex: "DIRETO.", "BARI", logo com ponto vermelho)
2. Cor dominante, bordas, ícone, formato (horizontal, quadrado, ícone pequeno)
3. Estilo visual: tem dot/badge colorido? borda? fundo transparente ou branco?
4. Tamanho aparente no contexto onde aparece (ícone pequeno de card, logo grande de header)
5. Contexto de uso aparente (card de banco, header, sidebar, login, email)

**Do print novo (asset que deve substituir):**
1. Diferenças visuais em relação ao antigo (removeu dot? mudou cor? simplificou?)
2. Formato esperado de saída (PNG, SVG, JPG)
3. Se é uma variante do mesmo arquivo ou um arquivo completamente novo

Registre: o que mudou entre os dois prints, e qual é o arquivo antigo no projeto.

---

## Fase 2 — Varredura do projeto

### 2.1 — Localizar o arquivo antigo em `src/assets/` e `public/`

Execute busca por nome/padrão do arquivo:

```
src/assets/**/*.(png|svg|jpg|jpeg|webp)
public/**/*.(png|svg|jpg|jpeg|webp)
```

Identifique o(s) arquivo(s) que correspondem visualmente ao print antigo pelo nome e pelo conteúdo visual.

### 2.2 — Localizar todos os usos do arquivo antigo no código

Busque em todos os arquivos `.tsx`, `.ts`, `.css`, `.scss`, `.html` por:

- `import X from '@/assets/...'` ou `import X from '../../assets/...'`
- `src={X}` ou `src="..."` com o caminho do arquivo
- `background-image: url(...)`
- Referências no `tailwind.config.*`
- Referências inline como `style={{ backgroundImage: 'url(...)' }}`
- Referências via objeto/map (ex: `{ direto: diretIcon, ... }`)

Para cada ocorrência, registre:
- Arquivo e linha
- Nome da variável de import
- Propriedades de layout associadas (`className`, `width`, `height`, `style`, `alt`, etc.)
- Contexto de uso (card, header, sidebar, etc.)

### 2.3 — Verificar se o arquivo novo já existe no projeto

Verifique se o novo asset já está disponível em `src/assets/` ou `public/`. Se sim, use-o diretamente. Se não, **solicite ao usuário** antes de prosseguir:

```
O novo asset não foi encontrado no projeto.
Por favor, forneça:
1. O arquivo do novo logo (arraste para src/assets/<pasta>/<nome>.png/.svg)
2. OU o caminho relativo do novo arquivo já existente no projeto
```

Não prossiga para a Fase 3 sem o arquivo novo.

---

## Fase 3 — Substituição

Com o novo arquivo confirmado:

1. **Se o novo arquivo deve substituir o antigo no mesmo path**: sobrescreva `src/assets/<pasta>/<nome>.ext` com o novo arquivo. Todos os imports existentes continuam válidos automaticamente — não altere nenhum código.

2. **Se o novo arquivo tem nome/path diferente**: atualize cada import que referencia o arquivo antigo para apontar para o novo. Preserve o nome da variável local (`diretoIcon`, `logoDireto`, etc.) para não quebrar o JSX.

3. **Em ambos os casos**: não altere NENHUMA propriedade da tag `<img>` ou `<Image>` — preserve `className`, `width`, `height`, `style`, `alt`, `priority`, `objectFit`, `fill` exatamente como estão.

4. **Para referências via objeto/map**: atualize apenas o valor do import, não a chave do objeto.

5. **Verifique se há usos em CSS/SCSS** com `url(...)` e atualize o path se necessário.

---

## Entradas esperadas

1. **Print 1**: screenshot/print do asset antigo no contexto real (não o arquivo isolado)
2. **Print 2**: screenshot/print do asset novo como deve ficar
3. **Arquivo novo**: o usuário deve fornecer o novo arquivo de asset OU confirmar que já está no projeto
4. **Escopo** (opcional): se deve substituir em todo o projeto ou apenas em partes

Se alguma entrada estiver ausente (especialmente o arquivo novo), registre e solicite antes de prosseguir.

---

## Checklist de substituição

Para cada arquivo alterado, confirme:

- [ ] Import atualizado para o novo arquivo
- [ ] `className` preservado exatamente
- [ ] `width` e `height` preservados exatamente
- [ ] `style` preservado exatamente
- [ ] `alt` preservado exatamente
- [ ] Nenhum outro atributo alterado
- [ ] Nenhuma linha de JSX movida ou reformatada além do necessário

---

## Validação obrigatória

Após todas as substituições:

1. `npm run typecheck` ou `tsc --noEmit`
2. `npm run lint`
3. Verifique visualmente (se possível) que o novo asset aparece nos contextos corretos

Se algum comando não puder ser executado, registre o motivo.

---

## Resposta final obrigatória

1. **Tipo de patch**: `functional-fix`
2. **Objetivo**: qual asset foi substituído e por quê
3. **Causa raiz**: por que havia asset antigo ainda em uso
4. **Arquivo antigo**: path exato
5. **Arquivo novo**: path exato
6. **Arquivos alterados**: lista exata de `.tsx`/`.ts`/`.css` modificados
7. **Ocorrências substituídas**: quantas e onde
8. **Propriedades de layout preservadas**: confirmação explícita
9. **Validações executadas**
10. **Garantia visual**: `Nenhum aspecto de webdesign, layout, UI/UX ou design visual foi alterado. Apenas o arquivo de asset foi trocado.`
