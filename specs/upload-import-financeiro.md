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
- [ ] Planilha com uma linha inválida não falha o import inteiro — processa o resto, reporta o erro específico
- [ ] Reenviar o mesmo arquivo (mesmo hash) não cria lançamentos duplicados
- [ ] Progresso de processamento chega ao front em lotes (não por linha), via WebSocket
- [ ] Se a conexão WebSocket cair no meio do processamento, o endpoint REST de status (`GET /financeiro/imports/:jobId/status`) permite recuperar o resultado final
