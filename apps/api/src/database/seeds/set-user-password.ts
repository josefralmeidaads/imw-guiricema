import bcrypt from 'bcrypt'

import { AppDataSource } from '../data-source'

/**
 * Define (ou cria) a conta local de um usuário com uma senha conhecida —
 * saída de emergência pra quando ninguém consegue mais entrar e o fluxo de
 * "Esqueci minha senha" não é uma opção (sem SMTP no ambiente, conta criada
 * só via Google e portanto sem `password_hash`, etc.).
 *
 * Roda com:
 *   pnpm --filter @imw/api exec tsx src/database/seeds/set-user-password.ts \
 *     <email> <senha> ["Nome Completo"] [role]
 *
 * A senha vem por ARGUMENTO, nunca hardcoded neste arquivo: senha real de
 * gente real não entra no git (o `dev12345` do seed.ts é diferente — é uma
 * credencial descartável de ambiente local, documentada como tal).
 *
 * Guard de produção idêntico ao de `seed.ts` — este script mexe direto em
 * credencial, é o último lugar do projeto que pode rodar contra o banco de
 * produção por acidente. Pra trocar a senha de alguém em produção existe a
 * tela Usuários (botão `KeyRound`, `PATCH /admin/users/:id/password`), que
 * passa por RBAC e auditoria; este script não passa por nada disso.
 */
function assertNotProduction(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'set-user-password.ts nunca roda com NODE_ENV=production — use a tela Usuários (botão de trocar senha) em vez disso.',
    )
  }

  const databaseUrl = process.env.DATABASE_URL ?? ''
  const isLocalDatabase =
    databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
  if (databaseUrl && !isLocalDatabase) {
    throw new Error(
      `DATABASE_URL não aponta pra um banco local (${databaseUrl.replace(/:\/\/.*@/, '://***@')}) — abortado por segurança.`,
    )
  }
}

async function main(): Promise<void> {
  assertNotProduction()

  const [email, password, name, role] = process.argv.slice(2)

  if (!email || !password) {
    throw new Error(
      'Uso: tsx src/database/seeds/set-user-password.ts <email> <senha> ["Nome"] [role]',
    )
  }
  if (password.length < 8) {
    // Mesma regra de `createUserSchema`/`updateUserPasswordSchema`
    // (packages/shared) — não faz sentido este atalho gravar uma senha que
    // o próprio sistema recusaria num formulário.
    throw new Error('A senha precisa ter no mínimo 8 caracteres.')
  }

  // Custo 10 — o MESMO usado pelo `bcrypt.hash` do fluxo real de cadastro,
  // pra o hash gravado aqui ser indistinguível de um criado pela aplicação.
  const passwordHash = await bcrypt.hash(password, 10)

  await AppDataSource.initialize()
  try {
    const existing: { id: string; name: string }[] = await AppDataSource.query(
      'SELECT id, name FROM "user" WHERE email = $1',
      [email],
    )

    if (existing.length > 0) {
      // Conta já existe: troca a senha e reativa. `deleted_at = NULL`
      // desfaz também uma eventual "remoção completa" — este script é a
      // saída de emergência, então nunca deixa a conta inacessível por um
      // estado antigo.
      await AppDataSource.query(
        `UPDATE "user"
            SET password_hash = $2,
                is_active = true,
                deleted_at = NULL,
                name = COALESCE($3, name),
                role = COALESCE($4, role)
          WHERE email = $1`,
        [email, passwordHash, name ?? null, role ?? null],
      )
      console.log(`Senha atualizada para "${existing[0]!.name}" (${email}).`)
      if (role) console.log(`Perfil definido como "${role}".`)
      return
    }

    await AppDataSource.query(
      `INSERT INTO "user" (id, name, email, password_hash, role, is_active)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, true)`,
      [name ?? email, email, passwordHash, role ?? 'super_admin'],
    )
    console.log(
      `Usuário criado: "${name ?? email}" (${email}), perfil "${role ?? 'super_admin'}".`,
    )
  } finally {
    await AppDataSource.destroy()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
