# Spec: Importação de Planilha Financeira

## Objetivo
Permitir upload de `movimento_diario_culto_guiricema.xlsx` ou `relatorio_financeiro_imw_guiricema.xlsx`, com processamento assíncrono e progresso em tempo real. Ver skill `websocket-progress-pattern` para o padrão técnico completo e `excel-import-validation` para as regras de parsing.

## Fluxo resumido
1. Upload multipart com progresso de transferência (Axios `onUploadProgress`).
2. Backend cria `ImportJob`, enfileira no BullMQ, responde `202 { jobId }`.
3. Front se inscreve via WebSocket no `jobId`.
4. Worker processa em lote, emite progresso.
5. Resultado final: resumo com total de linhas processadas, importadas e erros — mesmo formato de resultado que o `test-writer` deve usar como referência em testes.

## Idempotência
Hash do conteúdo do arquivo em `ImportJob.fileHash`. Reenvio do mesmo arquivo é bloqueado com aviso ao usuário, nunca duplica lançamentos silenciosamente.

## Critérios de aceite
- [x] Planilha com uma linha inválida não falha o import inteiro — processa o resto, reporta o erro específico
  - Provado pelos testes de parser já existentes antes desta auditoria: `excel-worship-service.parser.spec.ts` ("reporta erro de linha pra dízimo com nome mas sem valor, sem invalidar o restante", "valor não numérico numa oferta fixa gera erro de linha sem quebrar o resto") e `excel-monthly-report.parser.spec.ts` ("categoria de entrada desconhecida gera erro de linha sem quebrar o resto"). Em todos, `result.dto` continua populado com os dados válidos e `result.errors` traz o número da linha e a mensagem específica — e `import-worker.ts` chama o use case de criação mesmo com `errors.length > 0`, guardando o `errorLog` no `ImportJob`. Nenhum teste novo foi necessário aqui; já havia prova real rodando.
- [x] Reenviar o mesmo arquivo (mesmo hash) não cria lançamentos duplicados
  - Provado por `apps/api/src/modules/financeiro/application/use-cases/enqueue-import.use-case.spec.ts` (novo, 5 testes): hash inédito enfileira normalmente; reenvio do mesmo hash (inclusive com nome de arquivo diferente) retorna `duplicate: true` sem publicar de novo na fila, inclusive quando o job existente está `processing`/`done`; job com status `failed` permite retry reaproveitando a mesma linha (`resetForRetry`) sem criar um segundo `ImportJob`; conteúdo diferente (hash diferente) não é tratado como duplicata.
- [x] Progresso de processamento chega ao front em lotes (não por linha), via WebSocket
  - Provado por `apps/api/src/modules/financeiro/infrastructure/parsers/types.spec.ts` (novo, 5 testes) exercitando `RowProgressCounter` diretamente: nenhum disparo de `onBatch` antes de completar `PROGRESS_BATCH_SIZE` (50) linhas, disparo único ao completar o lote, novo disparo só no próximo múltiplo de 50, e `flushFinal` garantindo o progresso final mesmo em planilhas pequenas que nunca fecham um lote exato (caso real das duas planilhas da igreja). `import-worker.ts` repassa esse mesmo `onBatch` tanto pro `job.updateProgress` (BullMQ → WebSocket) quanto pra persistência em `ImportJob` — nenhuma outra granularidade de progresso existe no código.
- [x] Se a conexão WebSocket cair no meio do processamento, o endpoint REST de status (`GET /financeiro/imports/:jobId/status`) permite recuperar o resultado final
  - Provado por `apps/api/src/modules/financeiro/presentation/routes/import.routes.spec.ts` (novo, 6 testes) via `app.inject()` puro HTTP — nunca abre WebSocket. Um `ImportJob` fake é inserido diretamente já `done` (com e sem `errorLog`) e já `failed`, e o `GET /financeiro/imports/:jobId/status` devolve o resultado completo; também cobre 404 (job inexistente) e RBAC (401 sem token, 403 pra `content_admin`).
