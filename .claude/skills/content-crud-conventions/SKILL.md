---
name: content-crud-conventions
description: Use ao criar qualquer tela de CRUD no módulo de conteúdo (posts, eventos, carousel) para manter o mesmo padrão de tabela + painel lateral + diálogo de confirmação.
---

# Convenções — CRUD de conteúdo (posts, eventos, carousel)

Referência visual: `admin-conteudo-imw.html` (preview gerado no planejamento do projeto).

## Padrão de tela
- Tabela principal (Shadcn `Table`) com colunas: miniatura + título, tipo (badge), status (badge), data, local, ações.
- Botão "+ Novo" abre um painel lateral (Shadcn `Sheet`), nunca um modal central para formulários longos — painel lateral preserva contexto da tabela atrás.
- Editar reabre o mesmo painel, pré-preenchido.
- Excluir sempre abre `AlertDialog` de confirmação — nunca exclui direto no clique do ícone de lixeira.

## Badges de status
- `Publicado` → verde
- `Rascunho` → cinza neutro
- Tipo `Evento` → azul
- Tipo `Notícia` → âmbar

## Formulário (painel lateral)
Campos na mesma ordem para post e evento (campos de evento condicionais):
Tipo → Título → Subtítulo → Descrição → [Data, Local] (só se Evento) → Imagem de capa (dropzone) → Status.

## Carousel
- Lista com drag handle (`⠿`) visível, reordenação atualiza um `order` numérico sequencial ao soltar.
- Cada item tem toggle "Ativo" — desativar não remove do banco, só some do carousel público.
