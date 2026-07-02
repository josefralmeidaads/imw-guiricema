---
name: rbac-guard-checklist
description: Use sempre que adicionar uma rota nova (front ou backend) que deve ser restrita a um perfil específico (financial_manager, content_admin, ou ambos). Garante que a proteção seja aplicada nos dois lados, nunca só um.
---

# Checklist: adicionar uma rota protegida por perfil

O sistema tem 3 perfis: visitante (sem login), `content_admin`, `financial_manager` (mais `super_admin`, que acessa tudo). Toda rota nova precisa passar por este checklist.

## Backend (`apps/api`)
- [ ] A rota está registrada dentro de um grupo com `preHandler` de `requireRole(...)`, não com checagem manual dentro do controller.
- [ ] O middleware retorna `403` com corpo padronizado (`{ error, message }`) — nunca `401` para usuário autenticado mas sem permissão (401 é para não-autenticado).
- [ ] Se a rota expõe dado sensível (ex: nome de dizimista), o role check é específico para esse dado, não só para o módulo em geral.
- [ ] Teste automatizado cobrindo: sem token → 401; token de perfil errado → 403; token do perfil certo → 200.

## Frontend (`apps/admin`)
- [ ] A rota está envolvida por `RoleGuard` no roteador — não é uma checagem `if` dentro do componente.
- [ ] O item de menu correspondente só renderiza para o perfil certo.
- [ ] Se a rota/módulo é pesado (ex: financeiro com Recharts), o `React.lazy` do bundle dessa rota também está condicionado ao perfil — perfil errado não deve nem baixar o chunk.

## Lembrete
O guard do front é UX (evita mostrar algo que vai falhar), não é a barreira de segurança. A proteção real está sempre no backend. Nunca implementar uma rota nova no front assumindo que "o backend já vai validar depois" sem já ter o middleware do backend implementado junto.
