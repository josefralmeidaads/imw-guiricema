# Spec: Criação direta de usuário por super_admin + ajustes no cadastro público

## Objetivo
Hoje um `super_admin` só consegue **promover/rebaixar** usuários que já existem (auto-cadastrados via `POST /auth/register` ou `POST /auth/google`, sempre nascendo `role: null`, ver `specs/cadastro-usuario-google-oauth.md`). Falta a capacidade de um `super_admin` **provisionar uma conta nova diretamente**, já com o role definido (`content_admin`, `financial_manager` ou `super_admin`) — útil pra dar acesso a alguém (ex. tesoureiro) sem depender de auto-cadastro + aprovação.

Além disso, dois ajustes no fluxo de cadastro público existente:
1. Redirecionar para `/login` após cadastro bem-sucedido, em vez de deixar a pessoa autenticada direto na tela de pendência.
2. Mensagens de erro mais específicas no formulário de cadastro local.

## Criação direta de usuário (novo)
- `POST /admin/users` — mesmo path de `GET /admin/users`, método novo. `requireRole('super_admin')` exclusivamente (mesmo guard das outras rotas deste módulo — só quem já acessa a UsersPage pode criar).
- Usa o `createUserSchema`/`CreateUserDto` que já existe em `packages/shared/schemas/user.ts` (tinha sido previsto mas nunca ligado a uma rota).
- `CreateUserUseCase`: valida e-mail único (`ConflictError` → 409), faz hash da senha, cria o usuário **já com o `role` do payload** (nunca `null` — diferente do cadastro público, aqui quem cria já é super_admin e está decidindo o role conscientemente). Não gera sessão/token — quem chama é o super_admin logado, não a conta criada.
- A restrição "só admin pode tornar alguém super_admin/tesoureiro" é garantida estruturalmente: a tela inteira (`UsersPage`) e a rota já são `super_admin`-only, então não existe caminho pelo qual um `content_admin` ou usuário público escolha esses roles.
- Front: botão "+ Novo usuário" na `UsersPage`, abre `CreateUserSheet` (mesmo padrão de `PostFormSheet`: Sheet + React Hook Form + `zodResolver(createUserSchema)`), com Select de perfil reaproveitando as mesmas 3 opções já usadas na troca de role.

## Cadastro público — ajustes (sem mudar o contrato do backend)
- `POST /auth/register` e `POST /auth/google` continuam devolvendo sessão (accessToken + refresh cookie) exatamente como hoje — não alterar, já testado e coberto por `register.routes.spec.ts`/`google-login.routes.spec.ts`.
- Mudança é só no front: depois que `RegisterPage` detecta que a autenticação resultou de uma ação **desta página** (não de uma sessão pré-existente restaurada ao montar), chama `logout()` (descarta a sessão recém-criada) e navega para `/login` com `state: { registered: true }`. `LoginPage` mostra uma mensagem de sucesso quando esse state está presente.
- Aplica-se tanto ao cadastro local quanto ao "Cadastrar com Google" (mesmo componente `GoogleAuthButton`, ganha prop opcional `onCredential` pra sinalizar a `RegisterPage` que o credential veio de uma ação local, distinguindo de uma sessão já restaurada ao montar a página).
- Erros do formulário local: diferenciar e-mail duplicado (409, já existia), falha de rede (sem `response`), rate limit (429) e fallback genérico.

## Fora de escopo
- Não altera a regra de self-demote do `UpdateUserRoleUseCase` (já existente).
- Não adiciona convite por e-mail nem link de ativação — a conta criada por um super_admin já nasce pronta pra login com a senha definida na hora.

## Critérios de aceite
- [ ] `POST /admin/users` sem `super_admin` → `403`
- [ ] `POST /admin/users` com `super_admin`, role `financial_manager` → `201`, usuário criado com esse role (não `null`)
- [ ] `POST /admin/users` com e-mail já existente → `409`, sem duplicata
- [ ] Resposta de `POST /admin/users` nunca inclui `passwordHash`
- [ ] Front: cadastro local bem-sucedido navega para `/login` (não para `/` ou `/pendente`), sessão recém-criada é descartada
- [ ] Front: sessão já existente ao abrir `/cadastro` continua indo para `/` normalmente (sem logout indevido)

Testes de integração em `apps/api/src/modules/auth/presentation/routes/user-management.routes.spec.ts`, mesmo padrão de `buildTestApp` + repositórios fake já usado nos outros specs do módulo.
