# Spec: Persistência em disco + dropzone de importação financeira

## Objetivo
Fechar as duas lacunas conhecidas do fluxo de importação de planilha financeira (`specs/upload-import-financeiro.md` já cobre o resto do backend):
1. O arquivo enviado nunca é persistido em disco — hoje vira base64 dentro do payload do job BullMQ, só existindo transitoriamente no Redis. Sem auditoria do arquivo original, sem reprocessamento possível.
2. O botão "Importar planilha" em `apps/admin/src/modules/financeiro/components/lancamentos-section.tsx` está `disabled` (`title="Em breve"`) — nunca foi conectado ao backend.

Fora de escopo: exportação de planilha (`specs/export-planilha-financeiro.md`), mudança de regra de validação/parsing (`excel-import-validation` continua igual).

## Backend — persistência em disco + compressão condicional
- Novo port `apps/api/src/modules/financeiro/domain/services/spreadsheet-storage.port.ts`: `store(buffer, fileName): Promise<{ path, compressed }>` / `read(stored): Promise<Buffer>`.
- `infrastructure/storage/local-spreadsheet-storage.adapter.ts`: grava em `FINANCEIRO_UPLOADS_DIR` (default `./uploads/financeiro`), nome `randomUUID() + '.xlsx'` (nunca o nome do cliente — mesma razão de segurança do `LocalImageStorageAdapter` de `modules/uploads`). Se o buffer passar de `COMPRESSION_THRESHOLD_BYTES` (1MB), grava gzipado (`node:zlib`) com `.xlsx.gz` e marca `compressed: true`; `read()` faz o gunzip de volta.
- Migration aditiva em `import_job`: `stored_file_path varchar NULL`, `compressed boolean NOT NULL DEFAULT false`.
- O payload do BullMQ deixa de carregar `fileBase64` — passa a ser só `{ importJobId }`. `EnqueueImportUseCase` grava o arquivo em disco **antes** de criar o `ImportJob`/enfileirar; `import-worker.ts` lê do disco via o port em vez do base64 do payload.
- `docker-compose.yml` ganha volume nomeado pro diretório de uploads do financeiro, pra persistir entre restarts de container.

## Frontend — dropzone real + fila de progresso
- Redux Toolkit (já dependência, nunca configurado) é montado agora: `apps/admin/src/store` (`configureStore`) + `<Provider>` em `App.tsx`.
- `modules/financeiro/store/import-jobs.slice.ts` — fila de jobs em andamento (múltiplos imports simultâneos, cada um com progresso via WebSocket), conforme `apps/admin/CLAUDE.md` já prescrevia.
- `modules/financeiro/lib/import-socket.ts` — client WS seguindo a skill `websocket-progress-pattern` (token na primeira mensagem, nunca query string; fallback pro `GET /financeiro/imports/:jobId/status` se o socket cair).
- `modules/financeiro/api.ts` ganha `uploadSpreadsheetRequest(file, importType, onUploadProgress)`.
- `lancamentos-section.tsx`: botão "Importar planilha" deixa de estar desabilitado, abre um `Dropzone` (reaproveita `@imw/ui-kit`) aceitando `.xlsx`; ao enviar, mostra duas fases de progresso (upload → processamento), igual ao fluxo descrito na skill.

## Critérios de aceite
- [x] Upload de planilha grava o arquivo original em `FINANCEIRO_UPLOADS_DIR`, com o path persistido em `ImportJob.storedFilePath`.
- [x] Arquivo acima do limiar de compressão é gravado gzipado e lido de volta corretamente pelo worker (roundtrip sem perda).
- [x] O worker processa a planilha lendo do disco, não mais de um payload base64 no Redis.
- [x] No dashboard, o botão "Importar planilha" abre um dropzone real, envia o arquivo, mostra progresso de upload e de processamento em tempo real via WebSocket, e reflete o resultado final (sucesso/erros de linha/falha).
- [x] Reenviar o mesmo arquivo continua bloqueado por hash (comportamento já existente, não pode regredir).

## Auditoria (prova dos critérios)
_Preenchida em auditoria de cobertura de teste (2026-07-03)._

- **Upload grava em disco + path persistido**: `apps/api/src/modules/financeiro/application/use-cases/enqueue-import.use-case.spec.ts` ("grava o arquivo em disco (storage) ANTES de enfileirar, e persiste a referência no ImportJob") + `apps/api/src/modules/financeiro/infrastructure/storage/local-spreadsheet-storage.adapter.spec.ts` (grava de fato em disco, nome nunca derivado do nome do cliente).
- **Compressão + roundtrip pelo worker**: `local-spreadsheet-storage.adapter.spec.ts` prova o roundtrip byte-a-byte (pequeno sem compressão, grande gzipado). Lacuna encontrada e fechada nesta auditoria: não havia nenhum teste do `import-worker.ts` em si — adicionado `apps/api/src/modules/financeiro/infrastructure/queue/import-worker.spec.ts` (mocka só o `Worker` do `bullmq`, roda o processor real), incluindo um caso com o `LocalSpreadsheetStorageAdapter` REAL (não fake) lendo um arquivo gzipado real em disco, provando o roundtrip fim a fim através do worker.
- **Worker lê do disco, nunca base64 do payload**: mesmo `import-worker.spec.ts` novo — confirma que `job.data` só tem `{ importJobId }` (sem `fileBase64`) e que o processor busca o buffer via `SpreadsheetStoragePort.read()`, nunca de `job.data`. Combinado com `enqueue-import.use-case.spec.ts` ("O payload enfileirado carrega só a referência, nunca o conteúdo do arquivo").
- **Dropzone real + progresso via WebSocket + resultado final**: `apps/admin/src/modules/financeiro/store/import-jobs.slice.spec.ts` (transições de estado uploading→queued→processing→done/failed, múltiplos imports simultâneos), `apps/admin/src/modules/financeiro/api.spec.ts` (contrato do upload multipart + progresso). Lacunas encontradas e fechadas nesta auditoria: não havia teste do client WebSocket nem da apresentação da fila — adicionados `apps/admin/src/modules/financeiro/lib/import-socket.spec.ts` (token só na primeira mensagem, nunca na URL; dispatch correto de cada tipo de mensagem; fallback REST em queda de conexão real vs. fechamento intencional) e `apps/admin/src/modules/financeiro/components/import-panel.spec.ts` (rótulo/percentual de progresso pra cada fase, incluindo sucesso, erro de linha, falha e duplicata — `statusLabel`/`progressPercent` exportados do componente pra teste, mesmo padrão de `dashboard-section.tsx`; não há `@testing-library/react` configurado neste workspace, então a lógica de apresentação é testada como função pura, não por renderização).
- **Reenvio bloqueado por hash**: `enqueue-import.use-case.spec.ts` (5 casos: hash novo, reenvio enquanto `queued`/`processing`/`done`, retry após `failed`, hash diferente não é duplicata) + `import-jobs.slice.spec.ts` ("uploadDuplicateDetected") + `import-panel.spec.ts` ("reenvio do mesmo arquivo... mostra aviso de duplicata, não erro").
