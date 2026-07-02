---
name: websocket-progress-pattern
description: Use ao implementar upload de arquivo com processamento assíncrono que precisa reportar progresso em tempo real ao frontend (ex. import de planilha, geração de relatório sob demanda).
---

# Padrão: upload + processamento assíncrono com progresso em tempo real

## Duas fases, duas técnicas
1. **Transferência** (bytes do arquivo trafegando) → `onUploadProgress` do Axios no front. Síncrono, rápido, não precisa de WebSocket.
2. **Processamento** (worker lendo/validando/gravando, fora do ciclo HTTP) → WebSocket, porque acontece numa fila (BullMQ).

Nunca misturar as duas num "progresso" só — mostrar como duas etapas na UI ("Enviando arquivo... 100%" → "Processando planilha... 64%").

## Fluxo
1. Front envia arquivo via `multipart/form-data`, com `onUploadProgress`.
2. Backend salva arquivo, cria `ImportJob` (`status: queued`), enfileira job no BullMQ, responde `202 { jobId }`.
3. Front recebe `jobId`, abre/reusa conexão WebSocket, envia `{ type: 'subscribe', jobId }`.
4. Worker processa em lote (nunca emite progresso a cada linha — a cada ~50 linhas), chama `job.updateProgress(...)`.
5. `QueueEvents` no processo principal escuta `progress`/`completed`/`failed` do BullMQ e repassa via WebSocket para os sockets inscritos naquele `jobId`.
6. Front atualiza a UI em tempo real; ao `completed`, mostra resumo.

## Regras não-negociáveis
- Autenticação da conexão WS: token na **primeira mensagem**, nunca na query string (vaza em log de proxy).
- Sempre ter um endpoint REST de status (`GET /.../:jobId/status`) como fallback — se a WS cair, o front não pode ficar sem saber o resultado.
- Granularidade de eventos: por lote, nunca por unidade individual processada.
- Ao escalar para mais de uma instância da API, trocar o registry de conexões em memória por Redis Pub/Sub — mas a interface pública (`emitToJob`) não muda, então isso não deve vazar para quem consome o padrão.
