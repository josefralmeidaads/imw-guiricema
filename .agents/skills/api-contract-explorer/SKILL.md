---
name: api-contract-explorer
description: use when codex must inspect, infer, validate, type, or document api contracts, base urls, endpoints, payloads, responses, query params, auth headers, services, axios/fetch clients, or runtime requests in the local project. Use for safe api exploration before implementing frontend integrations, forms, tables, reports, uploads, validation flows, or visual pages that need real backend data.
---

# API Contract Explorer

## Regra principal

Use esta skill para descobrir e validar contratos de API do projeto com segurança.

A exploração de API é permitida somente quando:

1. o usuário pedir ou autorizar chamadas/requisições de API; ou
2. a task exigir integração real e o ambiente local já tiver configuração segura de desenvolvimento; e
3. as chamadas não forem destrutivas nem feitas contra produção com dados reais sem autorização explícita.

## Ordem obrigatória de leitura

1. `AGENT.md`
2. `.chatgpt-context/<projeto>/api-map.txt`
3. `.chatgpt-context/<projeto>/config-audit.md` ou `config-audit.json`
4. `.chatgpt-context/<projeto>/project-overview.md`
5. `.chatgpt-context/<projeto>/dependency-graph.txt`
6. `.chatgpt-context/<page>/api-map.txt`, se houver page alvo
7. `.chatgpt-context/<page>/page-context.txt`, se houver page alvo
8. clients HTTP reais do projeto (`axios`, `fetch`, `authApi`, `api`, services, repositories, gateways)
9. arquivos de tipos, schemas, adapters e hooks relacionados
10. `.env`, `.env.local` e configs somente para identificar nomes de variáveis e base URLs, sem expor segredos

## Descoberta estática

Antes de chamar API em runtime:

1. Localize o client HTTP principal.
2. Localize interceptors, headers, auth, refresh token e tratamento de erro.
3. Identifique `baseURL` e variáveis de ambiente usadas.
4. Identifique endpoints, métodos, payloads, query params e response handling.
5. Procure tipos TypeScript já existentes.
6. Procure schemas Yup/Zod, adapters, DTOs, mappers e fixtures.
7. Verifique se há mocks ou testes que documentam o contrato.

## Chamadas runtime permitidas

Priorize nesta ordem:

1. ambiente local/mock/dev
2. endpoints `GET`, `HEAD` ou `OPTIONS`
3. endpoints de consulta sem efeito colateral
4. endpoints de validação explicitamente seguros
5. `POST`, `PUT`, `PATCH` ou `DELETE` somente com autorização explícita e ambiente seguro

Nunca faça chamadas destrutivas contra produção sem autorização explícita e confirmação do ambiente.

## Segurança de credenciais e dados

1. Nunca imprima tokens, cookies, authorization headers, refresh tokens ou secrets.
2. Nunca copie valores sensíveis do `.env` para a resposta.
3. Pode citar nomes de variáveis, mas não seus valores secretos.
4. Não salve responses com dados pessoais em arquivos permanentes sem necessidade.
5. Mascare CPF, CNPJ, e-mail, telefone, IDs sensíveis e tokens ao reportar exemplos.
6. Use dados mínimos necessários para inferir tipos.

## Inferência de tipos

Quando houver response real ou fixture confiável:

1. derive interfaces TypeScript ou types locais
2. preserve nomes e padrões do projeto
3. se houver schema runtime, prefira Zod/Yup conforme stack real
4. se o payload variar, use tipos opcionais com justificativa
5. diferencie request DTO, response DTO e modelo de UI
6. crie adapter quando a UI não deve depender diretamente do DTO

## Integração com UI

Quando a API alimentar uma page visual:

1. não altere layout sem autorização visual explícita
2. conecte dados preservando o design existente
3. mantenha loading/error/empty states existentes, salvo autorização para alterar UI
4. se a page for nova por clone visual autorizado, implemente estados visuais compatíveis com o print e com o design system

## Validação obrigatória

Após integrar ou tipar API:

1. rode typecheck/build quando disponível
2. rode testes relacionados quando existirem
3. valide que o payload enviado bate com o contrato descoberto
4. valide que o response é tratado sem `any` desnecessário
5. registre endpoints consultados sem expor credenciais

## Resposta final obrigatória

Responda com:

1. tipo de patch apropriado: `api-contract-safe`, `functional-fix`, `internal-refactor-safe` ou `visual-implementation-authorized`
2. base URL identificada por variável ou client, sem segredo
3. endpoints analisados
4. métodos HTTP usados
5. payload request inferido
6. response inferido
7. tipos/adapters criados ou ajustados
8. validações executadas
9. limitações por falta de credencial, ambiente ou autorização

