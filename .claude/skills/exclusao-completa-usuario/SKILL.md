---
name: exclusao-completa-usuario
description: Use ao implementar ou revisar qualquer exclusão irreversível de usuário (ou entidade parecida) que tem referências históricas em outros módulos — garante que a auditoria/integridade não quebre.
---

# Exclusão irreversível com referências históricas em outros módulos

Contexto de origem: `specs/exclusao-completa-usuario.md` — "Remover por completo" um usuário, diferente do
soft delete (`isActive: false`, já coberto por `specs/exclusao-usuario-admin.md`).

## O problema geral
Uma entidade (usuário, mas o padrão vale para qualquer coisa referenciada por FK em módulos distantes —
ex. autor de post, responsável por lançamento financeiro) precisa **sumir de verdade** (não aparecer mais
em listagens, sem caminho de volta), mas linhas em outras tabelas apontam pro `id` dela sem
`ON DELETE CASCADE` — porque esse histórico é auditável e não pode simplesmente desaparecer junto.

## A técnica (nunca `DELETE FROM`)
1. **Marcador dedicado**, nunca reaproveitar o soft-delete existente. Um `deletedAt: Date | null` **novo**
   e **distinto** do campo de soft delete já usado (`isActive`, `deletedAt` do financeiro, etc.) — os dois
   convivem, cada um com sua semântica (reversível vs. definitivo). Nunca sobrepor o significado de um
   campo existente.
2. **PII scrub condicional**, nunca remoção de linha. Apagar os campos que identificam a pessoa
   (nome, e-mail, telefone, id de OAuth, hash de senha) diretamente na própria linha — a linha continua
   existindo, então nenhuma FK quebra. Campos únicos não-nulos (ex. `email`) precisam de um placeholder
   único (`deleted-${id}@dominio.local`), nunca `null` numa coluna `NOT NULL`.
3. **Exceção documentada de auditoria**: se algum campo da entidade tem peso de compliance maior que o
   resto (ex. nome de quem mexeu no financeiro), esse campo específico pode ficar de fora do scrub —
   decisão explícita registrada na spec (nunca uma regra "às vezes apaga, às vezes não" inventada
   silenciosamente na implementação).
4. **Sem caminho de volta**: qualquer rota de "reativar"/"desfazer" que já exista para o soft delete
   precisa recusar explicitamente quando o marcador novo estiver preenchido — nunca deixar os dois estados
   (soft e completo) compartilharem o mesmo botão/rota de reversão.
5. **Campos-snapshot em tabelas históricas não precisam de tratamento especial.** Se uma tabela distante já
   guarda uma cópia do nome/label no momento do evento (ex. `ScheduleAssignment.userName`), ela não depende
   de um join vivo — continua mostrando o histórico certo mesmo depois do scrub. O que ainda falta é um
   indicador visual ("Usuário removido") pra deixar claro que aquele nome é histórico, não uma pessoa ativa
   no sistema — geralmente um booleano exposto via a mesma porta/interface que o módulo distante já usa
   pra falar com o dono da entidade (nunca expor a rota administrativa completa pra um módulo que não tem
   RBAC pra ela).

## Checklist antes de implementar
- [ ] O marcador de exclusão completa é um campo novo, nunca reaproveita o de soft delete existente?
- [ ] Toda coluna única não-nula recebe um placeholder único, não `null`?
- [ ] A exceção de auditoria (se houver) está registrada explicitamente na spec, com o motivo?
- [ ] A rota de reversão do soft delete recusa quando o marcador de exclusão completa está preenchido?
- [ ] Nenhuma migration de FK/cascade foi necessária — se alguém propôs isso, é sinal de que o desenho
      está errado (a linha nunca deveria precisar sumir fisicamente).
