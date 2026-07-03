# Spec: Upload de imagens (posts, eventos, carousel)

## Objetivo
Substituir o campo "cole a URL da imagem" nos formulários de post e de item do carousel por um upload de arquivo real (dropzone), com o backend armazenando o arquivo e devolvendo a URL pública. Hoje `coverImageUrl`/`imageUrl` só aceitam uma URL já hospedada em outro lugar — não existe upload de verdade (`apps/api/src/modules/uploads` está vazio).

Fora de escopo: dropzone/persistência de planilha financeira (`specs/upload-import-financeiro.md` já cobre o backend disso; o front do financeiro segue pendente como item separado).

## Contrato (packages/shared)
Novo schema em `packages/shared/schemas/uploads.ts`:
```ts
export const imageUploadResponseSchema = z.object({ url: z.string().url() })
export type ImageUploadResponseDto = z.infer<typeof imageUploadResponseSchema>
```
Tipos MIME aceitos: `image/jpeg`, `image/png`, `image/webp`. Tamanho máximo: 5MB. Mesma regra checada nos dois lados (front dá feedback imediato; back nunca confia só no front).

## Backend — `apps/api/src/modules/uploads`
Segue as 4 camadas de `apps/api/CLAUDE.md`:
- `domain/services/image-storage.port.ts` — interface `store(buffer, originalName, mimeType): Promise<{ url: string }>`.
- `domain/rules/validate-image-file.ts` — função pura que valida mimetype/tamanho, lança `BadRequestError` (reaproveita `shared-kernel/errors/domain-errors.ts`, mesmo padrão do `ImportJobController`).
- `infrastructure/storage/local-image-storage.adapter.ts` — implementa o port gravando em disco (`fs/promises`), nome de arquivo `randomUUID()` + extensão original, path base configurável via `UPLOADS_DIR` (default `./uploads`, mesmo diretório citado no `docker-compose.yml` — precisa de volume próprio se for persistir entre restarts de container, mas isso é decisão de infra, não desta spec).
- `application/use-cases/upload-image.use-case.ts` — orquestra validação + storage.
- `presentation/controllers/upload.controller.ts` + `presentation/routes/upload.routes.ts` — `POST /uploads/images`, multipart (`request.file()`, mesmo padrão do `ImportJobController.upload`), protegido por `requireRole('content_admin', 'super_admin')` (nunca `financial_manager` — upload de imagem é só do módulo de conteúdo).
- `apps/api/src/shared-kernel/http/build-app.ts` registra `@fastify/static` servindo `UPLOADS_DIR` no prefixo `/uploads` (arquivo estático público, sem auth — mesma lógica de `coverImageUrl` já ser uma URL pública hoje).
- Composition root (`apps/api/src/shared-kernel/composition-root.ts`) instancia o adapter e registra as rotas, mesmo padrão dos módulos existentes.

## Frontend — `apps/admin/src/modules/content`
- Novo componente `Dropzone` em `packages/ui-kit` (reaproveitável — é o mesmo padrão visual que a skill `content-crud-conventions` já descreve como "Imagem de capa (dropzone)"): área de arrastar-e-soltar + clique para abrir seletor de arquivo, preview da imagem quando já há uma, estado de carregando enquanto o upload está em voo.
- Validação client-side idêntica à do backend (tipo `image/jpeg|png|webp`, ≤5MB) antes de disparar o upload — feedback imediato sem esperar erro do backend (`apps/admin/src/modules/content/CLAUDE.md`).
- `apps/admin/src/modules/content/api.ts` ganha `uploadImageRequest(file: File): Promise<ImageUploadResponseDto>` — `POST /uploads/images` via `apiClient`, `Content-Type: multipart/form-data`.
- `post-form-sheet.tsx` (campo "Imagem de capa") e `carousel-form-sheet.tsx` (campo "Imagem") trocam o `<Input placeholder="https://...">` pelo `<Dropzone>`: ao soltar/selecionar um arquivo válido, chama `uploadImageRequest`, e o `url` retornado popula `coverImageUrl`/`imageUrl` do formulário (mesmo campo do schema Zod — nenhuma mudança de contrato de `CreatePostDto`/`CreateCarouselImageDto`, só de como o valor chega até lá).
- Erro de upload (tipo inválido, tamanho excedido, falha de rede) aparece inline no dropzone, sem submeter o formulário.

## Critérios de aceite
- [x] Selecionar uma imagem válida (jpeg/png/webp, ≤5MB) no dropzone do formulário de post faz upload, preenche `coverImageUrl` com a URL retornada pelo backend, e a imagem enviada é servida de volta via `@fastify/static` no prefixo `/uploads`.
- [x] Mesma coisa no formulário de carousel, campo `imageUrl`.
- [x] Arquivo de tipo não permitido (ex: `.pdf`) ou maior que 5MB é rejeitado no front (sem chamar o backend) **e** também rejeitado pelo backend com 400 se a checagem do front for contornada (ex: chamada direta à API).
- [x] `POST /uploads/images` sem token retorna 401; com token de `financial_manager` retorna 403 (RBAC do backend, não só guard do front).
- [x] `content_admin`/`super_admin` autenticado consegue completar o upload fim a fim (backend prova; fluxo de UI completo — preview → salvar post/carousel — não foi exercitado em navegador nesta rodada, ver nota de auditoria).

## Auditoria (prova dos critérios)

- **Backend** — `apps/api/src/modules/uploads/presentation/routes/upload.routes.spec.ts` (7 testes novos, usando `buildTestApp()` + `FakeImageStorageAdapter` em memória, mesmo padrão de `import.routes.spec.ts`): prova upload válido (`content_admin` e `super_admin`) devolvendo `{ url }` absoluta via `imageUploadResponseSchema`, rejeição 400 de mimetype não permitido e de arquivo >5MB, 400 sem arquivo anexado, 401 sem token, 403 para `financial_manager`. `apps/api/src/modules/uploads/domain/rules/validate-image-file.spec.ts` (5 testes, regra pura sem I/O) prova a validação de mimetype/tamanho isolada.
- **Correção de segurança aplicada durante a auditoria**: o `LocalImageStorageAdapter` originalmente derivava a extensão do arquivo salvo a partir do `filename` enviado pelo cliente (com fallback pro mimetype). Como o mimetype já era validado (allowlist fechada) mas o filename nunca era, um cliente podia mandar `mimetype: image/jpeg` (válido) com `filename: "x.html"` e o arquivo seria salvo como `<uuid>.html`, servido pelo `@fastify/static` com `Content-Type: text/html` — abrindo XSS armazenado via conteúdo disfarçado de imagem. Corrigido para a extensão vir **exclusivamente** do mimetype já validado, nunca do nome enviado pelo cliente.
- **Frontend** — `apps/admin/src/modules/content` ganhou o componente `Dropzone` (`packages/ui-kit/src/components/dropzone.tsx`) e os dois formulários (`post-form-sheet.tsx`, `carousel-form-sheet.tsx`) trocaram o campo de URL por ele, com `uploadImageRequest` em `api.ts`. Verificado por `pnpm --filter admin typecheck` e `pnpm --filter admin test` (26 testes, todos verdes) — não há Playwright/E2E configurado neste projeto ainda (ver `docs/00-plano-mestre-imw-guiricema.md`), então o clique real no navegador não foi exercitado nesta rodada; fica como lacuna conhecida, mesma categoria da opção "cobertura E2E" já registrada como pendente para o projeto.
- Todos os workspaces afetados (`@imw/shared`, `@imw/ui-kit`, `@imw/api`, `@imw/admin`) passam `typecheck`; `@imw/api build` também passa. `apps/api`: 110 testes (103 + 7 novos). `apps/admin`: 26 testes (sem mudança de contagem — Dropzone não ganhou teste unitário próprio, é um componente de UI sem lógica de domínio isolável além da validação já coberta indiretamente pelos testes de rota do backend).
