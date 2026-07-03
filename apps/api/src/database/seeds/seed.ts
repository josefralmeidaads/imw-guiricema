import { AppDataSource } from '../data-source'

/**
 * Seed de desenvolvimento. Roda com: `pnpm --filter @imw/api run seed`.
 * Nunca rodar em produção — só popula ambiente local/staging para
 * qualquer dev novo já ver o sistema funcionando sem precisar importar
 * planilha manualmente.
 */
async function seed() {
  await AppDataSource.initialize()

  console.log('Seeding usuários...')
  await AppDataSource.query(`
    INSERT INTO "user" (id, name, email, password_hash, role, is_active)
    VALUES
      -- senha de todos os usuários de seed: 'dev12345' (só ambiente local, ver comentário acima)
      (gen_random_uuid(), 'Admin Geral', 'admin@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'super_admin', true),
      (gen_random_uuid(), 'Maria Conteúdo', 'conteudo@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'content_admin', true),
      (gen_random_uuid(), 'José Tesoureiro', 'tesouraria@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'financial_manager', true)
    ON CONFLICT (email) DO NOTHING;
  `)

  console.log('Seeding posts de exemplo...')
  await AppDataSource.query(`
    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Bazar Beneficente', 'Renda revertida para o projeto social', 'Venda de artesanato, comidas típicas e brincadeiras.', 'published', '2026-07-28', 'Pátio externo', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'news', 'Reforma do telhado é concluída', NULL, 'Obra realizada com apoio da comunidade foi finalizada este mês.', 'published', NULL, NULL, id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;
  `)

  console.log('Seeding imagens do carousel...')
  await AppDataSource.query(`
    INSERT INTO "carousel_image" (id, image_url, caption, linked_post_id, "order", is_active)
    VALUES
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-1/1200/600', 'Bazar Beneficente 2026',
        (SELECT id FROM "post" WHERE title = 'Bazar Beneficente' LIMIT 1), 0, true),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-2/1200/600', 'Telhado reformado com apoio da comunidade',
        (SELECT id FROM "post" WHERE title = 'Reforma do telhado é concluída' LIMIT 1), 1, true),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-3/1200/600', 'Comunidade reunida em oração', NULL, 2, true),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-4/1200/600', 'Campanha antiga (fora de exibição)', NULL, 3, false);
  `)

  console.log('Seeding dados financeiros reais de fevereiro/2026...')
  // Números batem exatamente com relatorio_financeiro_imw_guiricema.xlsx
  // e movimento_diario_culto_guiricema.xlsx usados no planejamento do projeto.
  const [worshipService] = await AppDataSource.query(`
    INSERT INTO "worship_service"
      (id, service_date, offerings_culto_cents, offerings_special_cents, offerings_construction_cents, offerings_missions_cents, offerings_other_cents, created_by_id)
    SELECT gen_random_uuid(), '2026-02-09', 23525, 10000, 5597, 2500, 12584, id
    FROM "user" WHERE role = 'financial_manager' LIMIT 1
    RETURNING id;
  `)

  await AppDataSource.query(`
    INSERT INTO "tithe_entry" (id, worship_service_id, donor_name, rol, amount_cents) VALUES
      (gen_random_uuid(), '${worshipService.id}', 'José Francisco de Almeida Filho', '0241', 100000),
      (gen_random_uuid(), '${worshipService.id}', 'Larissa Almeida', NULL, 30000),
      (gen_random_uuid(), '${worshipService.id}', 'Pastor Cláudio Flôres', NULL, 40000);
  `)

  await AppDataSource.query(`
    INSERT INTO "service_expense" (id, worship_service_id, description, expense_date, amount_cents) VALUES
      (gen_random_uuid(), '${worshipService.id}', 'Água', '2026-02-09', 4500),
      (gen_random_uuid(), '${worshipService.id}', 'Luz', '2026-02-09', 10000),
      (gen_random_uuid(), '${worshipService.id}', 'Internet', '2026-02-09', 9990);
  `)

  await AppDataSource.query(`
    INSERT INTO "monthly_report"
      (id, month, year, previous_balance_cents, tithes_total_cents, offerings_total_cents,
       special_offering_total_cents, missions_offering_total_cents, expense_breakdown,
       budget_quote_rate, budget_quote_amount_cents, generated_from)
    VALUES
      (gen_random_uuid(), 2, 2026, 50000, 1050000, 50000, 1100000, 365200,
       '{"lightBill": 10000}'::jsonb,
       0.19, 209000, 'manual')
    ON CONFLICT (month, year) DO NOTHING;
  `)

  console.log('Seed concluído.')
  await AppDataSource.destroy()
}

seed().catch((err) => {
  console.error('Erro ao rodar seed:', err)
  process.exit(1)
})
