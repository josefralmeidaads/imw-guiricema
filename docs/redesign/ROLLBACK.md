# Rollback — Redesign do site público (IMW Guiricema)

## Estado do git

- Branch original: `main` (intocada — nada foi commitado nela).
- Commit original (ponto de partida): `7e9a20b` (`origin/main`, "style(admin): redesign visual Fase 5 — demais páginas autenticadas (#31)").
- Branch de trabalho: `feat/redesign-site-publico-imw`, criada a partir de `origin/main`.
- Tag de backup local: `backup-pre-redesign-20260716-0603`, apontando para `7e9a20b`.
- **Nenhum commit foi criado nesta branch** — todas as mudanças estão no working tree (`git status` mostra tudo como modificado/novo/deletado, não commitado). Sem push, sem deploy.

## Como reverter tudo (descartar o redesign completamente)

```bash
git checkout main
git branch -D feat/redesign-site-publico-imw   # opcional, só se quiser apagar a branch
```

`main` nunca foi tocada — o repositório volta exatamente ao estado de `7e9a20b`.

## Como reverter só o working tree da branch de trabalho (mantendo a branch)

```bash
git checkout feat/redesign-site-publico-imw
git reset --hard backup-pre-redesign-20260716-0603
```

**Atenção**: isso descarta todo o trabalho não commitado desta tarefa (site, backend de contato, migration). Só use se tiver certeza.

## Migration aplicada no Postgres local

A migration `CreateContactMessageTable1700000000017` **já foi executada** contra o Postgres local (não é reversível só desfazendo o git — o schema do banco também mudou). Para reverter o banco também:

```bash
cd apps/api
pnpm run migration:revert
```

Isso roda o `down()` da migration mais recente (`DROP TABLE contact_message`) — seguro porque a tabela é nova e local, mas **não faça isso se já houver mensagens reais de contato salvas** que você queira manter.

## Arquivos alterados

Ver `docs/redesign/FINAL-REPORT.md`, seção "Arquivos alterados", para a lista completa por app.

## Specs supersedidas (histórico, não apagadas)

- `specs/home-premium-redesign.md` — identidade editorial anterior, marcada como supersedida.
- `specs/site-redesign-dark-cinematic.md` — Fase 1 autoral (descartada), marcada como supersedida.
- `specs/site-mockup-fidelity-redesign.md` — spec vigente desta entrega.
- `specs/site-contact-form.md` — spec do novo formulário de contato.
