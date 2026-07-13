# Skill: webauthn-passkeys

Use ao implementar ou revisar qualquer parte do login biométrico (WebAuthn/Passkeys) do
`apps/admin` — cadastro de credencial, cerimônia de login sem senha, RP ID, contador de
assinatura. Ver `specs/webauthn-biometric-login.md` para a spec completa.

## O padrão em uma frase
WebAuthn é o jeito web-nativo de "login por digital no Android e Face ID no iOS" — o navegador
decide qual autenticador de plataforma acionar, o sistema nunca escreve código específico de SO.

## RP ID — o erro mais comum
`rpID` no `@simplewebauthn/server` precisa ser **exatamente** o domínio onde o admin roda —
`admin.imwguiricema.com.br` em produção, `localhost` em dev (exceção nativa do padrão, funciona
sem HTTPS). Nunca o domínio da API. Se o `rpID` não bater com a origem que abriu o diálogo do
navegador, a cerimônia falha silenciosamente ou o navegador nem oferece o autenticador — sempre o
primeiro suspeito quando "não aparece o prompt de biometria".

`origin` esperado pelo `verifyRegistrationResponse`/`verifyAuthenticationResponse` também precisa
bater exatamente (protocolo + host + porta) com de onde o front chamou — configurar via env var,
nunca hardcoded, porque dev (`http://localhost:5174`) e produção
(`https://admin.imwguiricema.com.br`) são diferentes.

## Nunca implementar a criptografia na mão
`@simplewebauthn/server` (backend) e `@simplewebauthn/browser` (front) — bibliotecas maduras que
já tratam challenge/nonce, verificação de assinatura, extensões do protocolo. Reimplementar isso é
superfície de ataque desnecessária.

## Contador de assinatura (signCount) é proteção contra clonagem
Toda autenticação bem-sucedida devolve um `newCounter` — se ele for menor ou igual ao `signCount`
salvo no banco, é sinal de que o autenticador (chave privada) foi clonado. Rejeitar com erro claro
e, dependendo da severidade, considerar revogar a credencial — nunca aceitar silenciosamente "pra
não incomodar o usuário".

## Biometria é sempre um método A MAIS, nunca o único
Cadastro exige sessão já autenticada por outro método (senha ou Google) — nunca existe "criar
conta só com biometria". Login com biometria continua coexistindo com e-mail+senha e Google OAuth,
nunca os substitui. Isso é decisão de produto documentada na spec, não detalhe técnico — não
"simplificar" removendo os outros métodos depois que a biometria existir.

## Um usuário pode ter várias credenciais
Uma por dispositivo/navegador (celular, notebook...). Sempre pedir um apelido (`label`) no
cadastro pra o usuário reconhecer qual é qual numa lista de "remover dispositivo" depois — nunca
mostrar só o `credentialId` cru pro usuário.

## Camadas
Segue a mesma Clean Architecture do resto de `apps/api` (`domain/application/infrastructure/
presentation`) — ver `apps/api/CLAUDE.md`. As funções do `@simplewebauthn/server` são puras o
bastante pra serem chamadas direto dos use cases, sem precisar de mais uma camada de "port" (
diferente de WhatsApp, que tem múltiplos provedores reais concorrentes).

## Migration
Nova tabela `webauthn_credential` — como qualquer migration deste projeto, escrever não é o mesmo
que aplicar (ver a skill `database-migration-workflow`, incidente real desta mesma sessão): revisar
com `migration-reviewer`, depois `pnpm --filter api migration:run` de verdade antes de considerar
pronto.
