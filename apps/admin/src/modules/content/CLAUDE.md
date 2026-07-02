# apps/admin/src/modules/content — CRUD de posts, eventos e carousel

Escopo do subagent `content-specialist`.

## O que vive aqui
- CRUD de `Post` (`type: 'news' | 'event'`) — mesmo formulário para os dois tipos, campos condicionais (`eventDate`/`eventLocation` só aparecem quando `type === 'event'`).
- Upload de imagem de capa por post.
- Gestão do `CarouselImage`: lista reordenável (drag-and-drop), toggle ativo/inativo, vínculo opcional a um `Post`.

## Regras
- Todo post nasce como `draft`. Só vira `published` por ação explícita do usuário (nunca automático).
- Exclusão é **soft delete** (`deletedAt`) — nunca `DELETE` físico. Post publicado excluído por engano precisa ser recuperável.
- Reordenação do carousel: ao soltar um item, recalcular `order` de todos os itens afetados numa única call (não uma call por item movido).
- Upload de imagem: validar tipo (`image/jpeg`, `image/png`, `image/webp`) e tamanho (máx. 5MB) no front antes de enviar — feedback imediato, sem esperar erro do backend.
- Toda tabela desta seção usa o mesmo padrão de formulário/tabela/diálogo — ver skill `content-crud-conventions` antes de criar uma tela nova.
