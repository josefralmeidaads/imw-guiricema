# Spec: CRUD de Posts, Eventos e Carousel

## Objetivo
Permitir que o `content_admin` gerencie notícias, eventos e o carousel da home, sem acesso a nada do módulo financeiro.

## Entidade `Post`
Unificada para notícia e evento (`type: 'news' | 'event'`) — mesmo CRUD, mesmo formulário, campos condicionais.

## Regras
- Todo post nasce `draft`. Publicação é ação explícita (`status: 'draft' → 'published'`), nunca automática ao salvar.
- Exclusão é soft delete (`deletedAt`) — post publicado excluído por engano deve ser recuperável.
- Evento tem `eventDate` e `eventLocation` obrigatórios; notícia não tem esses campos.
- Upload de imagem de capa: validado no front (tipo, tamanho ≤5MB) antes do envio.

## Carousel
- `CarouselImage` pode ou não estar vinculada a um `Post` (`linkedPostId` opcional).
- Reordenação via drag-and-drop recalcula `order` de todos os itens afetados numa única requisição.
- Toggle "ativo/inativo" não remove do banco — só controla exibição no site público.

## Critérios de aceite
- [ ] Post criado como rascunho não aparece em `apps/site` até ser publicado
- [ ] Excluir um post publicado o remove do site público mas o registro permanece no banco com `deletedAt` preenchido
- [ ] Reordenar 5 itens do carousel gera 1 requisição, não 5
- [ ] `content_admin` não consegue acessar nenhuma rota de `/financeiro/*` (nem UI, nem API — 403 do backend)
