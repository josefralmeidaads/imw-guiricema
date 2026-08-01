import { calcularCotaOrcamentaria } from '../../modules/financeiro/domain/rules/calcular-cota-orcamentaria'
import { Money } from '../../modules/financeiro/domain/value-objects/money.vo'
import { AppDataSource } from '../data-source'
import type { MonthlyReportExpenseBreakdownRaw } from '../entities/monthly-report.entity'

/**
 * Seed de desenvolvimento. Roda com:
 *   pnpm --filter @imw/api run seed              (idempotente — ON CONFLICT DO NOTHING, não apaga nada)
 *   pnpm --filter @imw/api run seed -- --reset   (TRUNCATE de todas as tabelas de domínio antes de repopular)
 *
 * Nunca rodar em produção — só popula ambiente local/staging para qualquer
 * dev novo já ver o sistema funcionando (dashboard financeiro, conteúdo,
 * carousel) sem precisar importar planilha manualmente. Ver guard logo no
 * início de seed().
 *
 * IMPORTANTE: os 4 usuários abaixo (email/senha/role) são usados pela suíte
 * E2E Playwright (apps/admin/e2e/helpers/auth.ts, SEED_USERS) — não altere
 * essas 4 linhas. Pode adicionar usuários novos além deles.
 */

/** Tabelas de domínio truncadas por `--reset` — uma única query, CASCADE cobre as FKs. */
const DOMAIN_TABLES = [
  'financial_audit_log',
  'tithe_entry',
  'service_expense',
  'worship_service',
  'monthly_report',
  'import_job',
  'carousel_image',
  'post',
  'analytics_summary',
  'schedule_assignment',
  'schedule_person_capability',
  'refresh_token',
  'user',
] as const

/**
 * Guard mais importante deste arquivo: precisa rodar ANTES de qualquer
 * query (inclusive antes de `AppDataSource.initialize()`), sem exceção nem
 * flag que faça bypass — nem `--reset` escapa disso.
 */
function assertNotProduction(): void {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Seed de desenvolvimento não pode rodar em produção (NODE_ENV=production). Abortando antes de tocar no banco.',
    )
    process.exit(1)
  }
}

function centsFromReais(reais: number): number {
  return Math.round(reais * 100)
}

interface MonthYear {
  month: number
  year: number
}

/** 12 meses seguidos terminando no mês atual (real, do relógio da máquina rodando o seed). */
function last12Months(): MonthYear[] {
  const now = new Date()
  return Array.from({ length: 12 }, (_, idx) => {
    const offsetFromNow = 11 - idx
    const d = new Date(now.getFullYear(), now.getMonth() - offsetFromNow, 1)
    return { month: d.getMonth() + 1, year: d.getFullYear() }
  })
}

/** Variação leve mês a mês nas 12 categorias fixas de despesa (todas em centavos). */
function buildExpenseBreakdown(i: number): MonthlyReportExpenseBreakdownRaw {
  return {
    lightBill: centsFromReais(180 + (i % 4) * 25),
    pastoralSubsidy: centsFromReais(3200 + (i % 6) * 150),
    pastoralCaw: centsFromReais(120 + (i % 3) * 15),
    pastoralInss: centsFromReais(450 + (i % 4) * 20),
    pastoralGas: centsFromReais(110 + (i % 3) * 10),
    pastoralAnuenio11: centsFromReais(130 + (i % 2) * 10),
    pastoralExpedient10: centsFromReais(115 + (i % 2) * 8),
    missionaryOffering: centsFromReais(280 + (i % 5) * 30),
    constructionMaterials: centsFromReais(150 + (i % 7) * 60),
    water: centsFromReais(55 + (i % 3) * 6),
    internet: centsFromReais(99.9),
    others: centsFromReais(180 + (i % 4) * 25),
  }
}

function sumExpenseBreakdown(
  breakdown: MonthlyReportExpenseBreakdownRaw,
): number {
  return Object.values(breakdown).reduce((total, value) => total + value, 0)
}

interface MonthlyProfile {
  tithesCents: number
  offeringsCultoCents: number
  offeringsConstructionCents: number
  offeringsOtherCents: number
  specialCents: number
  missionsCents: number
  generatedFrom: 'manual' | 'imported' | 'aggregated_from_services'
}

/**
 * 11 dos 12 meses do histórico — valores fixos, mas variados mês a mês, para
 * o gráfico de tendência do dashboard mostrar oscilação real (dízimos entre
 * ~R$6.500 e ~R$14.000, ofertas entre ~R$2.900 e ~R$6.000 — a base
 * dízimos+ofertas cruza o limite de R$10.000 da cota orçamentária em alguns
 * meses e fica abaixo em outros). O 12º mês (o mais recente) é derivado dos
 * WorshipService lançados de verdade em seedCurrentMonthWorshipServices, não
 * fica fixo aqui.
 */
const HISTORY_PROFILES: MonthlyProfile[] = [
  {
    tithesCents: centsFromReais(6_800),
    offeringsCultoCents: centsFromReais(2_100),
    offeringsConstructionCents: centsFromReais(500),
    offeringsOtherCents: centsFromReais(350),
    specialCents: centsFromReais(1_800),
    missionsCents: centsFromReais(900),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(7_200),
    offeringsCultoCents: centsFromReais(2_200),
    offeringsConstructionCents: centsFromReais(550),
    offeringsOtherCents: centsFromReais(350),
    specialCents: centsFromReais(2_200),
    missionsCents: centsFromReais(1_100),
    generatedFrom: 'imported',
  },
  {
    tithesCents: centsFromReais(12_500),
    offeringsCultoCents: centsFromReais(3_400),
    offeringsConstructionCents: centsFromReais(900),
    offeringsOtherCents: centsFromReais(500),
    specialCents: centsFromReais(6_500),
    missionsCents: centsFromReais(2_400),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(6_500),
    offeringsCultoCents: centsFromReais(2_100),
    offeringsConstructionCents: centsFromReais(500),
    offeringsOtherCents: centsFromReais(400),
    specialCents: centsFromReais(1_900),
    missionsCents: centsFromReais(950),
    generatedFrom: 'imported',
  },
  {
    tithesCents: centsFromReais(9_300),
    offeringsCultoCents: centsFromReais(2_500),
    offeringsConstructionCents: centsFromReais(700),
    offeringsOtherCents: centsFromReais(400),
    specialCents: centsFromReais(3_800),
    missionsCents: centsFromReais(1_600),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(7_000),
    offeringsCultoCents: centsFromReais(2_000),
    offeringsConstructionCents: centsFromReais(500),
    offeringsOtherCents: centsFromReais(400),
    specialCents: centsFromReais(2_100),
    missionsCents: centsFromReais(1_050),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(13_800),
    offeringsCultoCents: centsFromReais(3_900),
    offeringsConstructionCents: centsFromReais(1_100),
    offeringsOtherCents: centsFromReais(600),
    specialCents: centsFromReais(8_900),
    missionsCents: centsFromReais(3_600),
    generatedFrom: 'imported',
  },
  {
    tithesCents: centsFromReais(8_200),
    offeringsCultoCents: centsFromReais(2_200),
    offeringsConstructionCents: centsFromReais(600),
    offeringsOtherCents: centsFromReais(400),
    specialCents: centsFromReais(2_600),
    missionsCents: centsFromReais(1_300),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(6_900),
    offeringsCultoCents: centsFromReais(2_150),
    offeringsConstructionCents: centsFromReais(500),
    offeringsOtherCents: centsFromReais(400),
    specialCents: centsFromReais(2_000),
    missionsCents: centsFromReais(1_000),
    generatedFrom: 'manual',
  },
  {
    tithesCents: centsFromReais(11_000),
    offeringsCultoCents: centsFromReais(2_900),
    offeringsConstructionCents: centsFromReais(800),
    offeringsOtherCents: centsFromReais(600),
    specialCents: centsFromReais(5_200),
    missionsCents: centsFromReais(2_100),
    generatedFrom: 'aggregated_from_services',
  },
  {
    tithesCents: centsFromReais(14_000),
    offeringsCultoCents: centsFromReais(4_000),
    offeringsConstructionCents: centsFromReais(1_200),
    offeringsOtherCents: centsFromReais(800),
    specialCents: centsFromReais(9_200),
    missionsCents: centsFromReais(3_800),
    generatedFrom: 'aggregated_from_services',
  },
]

interface WorshipServiceSeed {
  day: number
  offeringsCultoCents: number
  offeringsSpecialCents: number
  offeringsConstructionCents: number
  offeringsMissionsCents: number
  offeringsOtherCents: number
  tithes: { donorName: string; rol: string | null; amountCents: number }[]
  expenses: { description: string; amountCents: number }[]
}

/** Cultos do mês mais recente — alimenta a tabela "Lançamentos de Culto Recentes" (paginação). */
const CURRENT_MONTH_SERVICES: WorshipServiceSeed[] = [
  {
    day: 5,
    offeringsCultoCents: 32_500,
    offeringsSpecialCents: 8_000,
    offeringsConstructionCents: 4_500,
    offeringsMissionsCents: 2_000,
    offeringsOtherCents: 9_500,
    tithes: [
      { donorName: 'José Carlos Ferreira', rol: '0512', amountCents: 120_000 },
      { donorName: 'Juliana Souza Lima', rol: null, amountCents: 65_000 },
      { donorName: 'Antônio Ribeiro Neto', rol: '0630', amountCents: 85_000 },
    ],
    expenses: [
      { description: 'Água', amountCents: 4_700 },
      { description: 'Luz', amountCents: 9_800 },
    ],
  },
  {
    day: 12,
    offeringsCultoCents: 28_800,
    offeringsSpecialCents: 5_000,
    offeringsConstructionCents: 6_200,
    offeringsMissionsCents: 1_800,
    offeringsOtherCents: 8_700,
    tithes: [
      { donorName: 'Fernanda Costa Oliveira', rol: null, amountCents: 95_000 },
      { donorName: 'Roberto Carlos Pereira', rol: '0455', amountCents: 70_000 },
    ],
    expenses: [{ description: 'Internet', amountCents: 9_990 }],
  },
  {
    day: 19,
    offeringsCultoCents: 35_300,
    offeringsSpecialCents: 12_000,
    offeringsConstructionCents: 7_300,
    offeringsMissionsCents: 3_000,
    offeringsOtherCents: 11_000,
    tithes: [
      { donorName: 'Marcos Vinícius Alves', rol: null, amountCents: 130_000 },
      {
        donorName: 'Patrícia Gonçalves Santos',
        rol: '0388',
        amountCents: 80_000,
      },
      { donorName: 'Luiz Henrique Barbosa', rol: null, amountCents: 55_000 },
      { donorName: 'Sandra Regina Martins', rol: null, amountCents: 50_000 },
    ],
    expenses: [
      { description: 'Material de limpeza', amountCents: 3_200 },
      { description: 'Manutenção do som', amountCents: 15_000 },
    ],
  },
  {
    day: 26,
    offeringsCultoCents: 24_200,
    offeringsSpecialCents: 4_000,
    offeringsConstructionCents: 5_100,
    offeringsMissionsCents: 1_500,
    offeringsOtherCents: 7_600,
    tithes: [
      { donorName: 'Camila Rodrigues Nunes', rol: null, amountCents: 90_000 },
      { donorName: 'Eduardo Henrique Costa', rol: '0721', amountCents: 68_000 },
    ],
    expenses: [{ description: 'Água', amountCents: 4_300 }],
  },
]

async function seedUsers(): Promise<void> {
  console.log('Seeding usuários...')
  await AppDataSource.query(`
    INSERT INTO "user" (id, name, email, password_hash, role, is_active)
    VALUES
      -- senha de todos os usuários de seed: 'dev12345' (só ambiente local, ver comentário acima)
      (gen_random_uuid(), 'Admin Geral', 'admin@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'super_admin', true),
      (gen_random_uuid(), 'Maria Conteúdo', 'conteudo@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'content_admin', true),
      (gen_random_uuid(), 'José Tesoureiro', 'tesouraria@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'financial_manager', true),
      (gen_random_uuid(), 'Pedro Mídia', 'midia@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'user_music', true),
      -- Escalações → Louvor (ver specs/escalacoes-louvor-rodizio.md) — pool
      -- mínimo pra testar geração de rodízio localmente (sem isso
      -- listActiveLouvorMembers() devolve vazio e a geração falha com
      -- EmptyRotationPoolError).
      (gen_random_uuid(), 'Rafael Louvor', 'louvor@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'content_admin_louvor', true),
      (gen_random_uuid(), 'Ana Back Vocal', 'ana.backvocal@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_back_vocal', true),
      (gen_random_uuid(), 'Bruno Back Vocal', 'bruno.backvocal@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_back_vocal', true),
      (gen_random_uuid(), 'Carla Back Vocal', 'carla.backvocal@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_back_vocal', true),
      (gen_random_uuid(), 'Diego Back Vocal', 'diego.backvocal@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_back_vocal', true),
      (gen_random_uuid(), 'Elias Instrumental', 'elias.instrumental@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_instrumental', true),
      (gen_random_uuid(), 'Fabiana Instrumental', 'fabiana.instrumental@imwguiricema.org.br', '$2b$10$zax89DWEP7Oktb7hh5NV5ua3lgEE7lnzx4z.6crlRypjulMeOO4Ge', 'louvor_instrumental', true)
    ON CONFLICT (email) DO NOTHING;
  `)
}

async function seedContent(): Promise<void> {
  console.log('Seeding posts de exemplo (news/event, published/draft)...')
  await AppDataSource.query(`
    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Bazar Beneficente', 'Renda revertida para o projeto social', 'Venda de artesanato, comidas típicas e brincadeiras.', 'published', '2026-07-28', 'Pátio externo', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'news', 'Reforma do telhado é concluída', NULL, 'Obra realizada com apoio da comunidade foi finalizada este mês.', 'published', NULL, NULL, id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Culto de Ação de Graças', 'Celebrando as bênçãos do ano', 'Culto especial de gratidão com participação dos grupos de louvor da igreja.', 'published', '2026-11-22', 'Templo sede', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Retiro de Jovens 2026', 'Três dias de comunhão e ensino', 'Retiro anual do ministério de jovens em sítio na região da Zona da Mata.', 'draft', '2026-09-18', 'Sítio Recanto da Paz', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'news', 'Campanha do Agasalho arrecada mais de 300 peças', NULL, 'Doações serão distribuídas para famílias em situação de vulnerabilidade no inverno.', 'published', NULL, NULL, id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Escola Bíblica de Férias', 'Para crianças de 4 a 12 anos', 'Uma semana de atividades lúdicas e ensino bíblico infantil no período de férias escolares.', 'published', '2026-07-20', 'Salão social', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'news', 'Novo horário de cultos aos domingos', NULL, 'A partir do próximo mês, o culto noturno passa a começar às 19h.', 'published', NULL, NULL, id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Mutirão de limpeza do templo', 'Todos são bem-vindos a ajudar', 'Ação comunitária de organização e limpeza geral antes das celebrações de fim de ano.', 'draft', '2026-12-05', 'Templo sede', id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'news', 'Igreja se prepara para celebrar 40 anos de fundação', NULL, 'Comissão organizadora já trabalha na programação especial de aniversário.', 'draft', NULL, NULL, id, now()
    FROM "user" WHERE role = 'content_admin' LIMIT 1;

    INSERT INTO "post" (id, type, title, subtitle, description, status, event_date, event_location, author_id, created_at)
    SELECT gen_random_uuid(), 'event', 'Conferência de Casais', 'Um tempo para investir no casamento', 'Palestras e momentos de casal com convidados de outras congregações da região.', 'published', '2026-10-10', 'Templo sede', id, now()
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
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-4/1200/600', 'Campanha antiga (fora de exibição)', NULL, 3, false),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-5/1200/600', 'Culto de Ação de Graças 2026',
        (SELECT id FROM "post" WHERE title = 'Culto de Ação de Graças' LIMIT 1), 4, true),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-6/1200/600', 'Campanha do Agasalho 2026',
        (SELECT id FROM "post" WHERE title = 'Campanha do Agasalho arrecada mais de 300 peças' LIMIT 1), 5, true),
      (gen_random_uuid(), 'https://picsum.photos/seed/imw-7/1200/600', 'Conferência de Casais — inscrições abertas',
        (SELECT id FROM "post" WHERE title = 'Conferência de Casais' LIMIT 1), 6, true);
  `)
}

/**
 * Dado real de fevereiro/2026 — números batem exatamente com
 * relatorio_financeiro_imw_guiricema.xlsx e movimento_diario_culto_guiricema.xlsx
 * usados no planejamento do projeto (ver skill cota-orcamentaria-rule, caso
 * de teste de referência). Mantido tal como estava — não mexer nos valores.
 */
async function seedFinanceiroBaseline(): Promise<void> {
  console.log('Seeding dados financeiros reais de fevereiro/2026...')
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
}

function closingBalanceCents(
  openingCents: number,
  profile: MonthlyProfile,
  i: number,
): number {
  const incomeCents =
    profile.tithesCents +
    profile.offeringsCultoCents +
    profile.offeringsConstructionCents +
    profile.offeringsOtherCents +
    profile.specialCents +
    profile.missionsCents
  const expensesCents = sumExpenseBreakdown(buildExpenseBreakdown(i))
  return openingCents + incomeCents - expensesCents
}

interface InsertMonthlyReportInput {
  month: number
  year: number
  previousBalanceCents: number
  profile: MonthlyProfile
  expenseBreakdownIndex: number
}

async function insertMonthlyReport({
  month,
  year,
  previousBalanceCents,
  profile,
  expenseBreakdownIndex,
}: InsertMonthlyReportInput): Promise<void> {
  const offeringsTotalCents =
    profile.offeringsCultoCents +
    profile.offeringsConstructionCents +
    profile.offeringsOtherCents

  // Cota orçamentária SEMPRE calculada pela função de domínio real — nunca
  // hardcoded (ver skill cota-orcamentaria-rule).
  const cota = calcularCotaOrcamentaria(
    Money.fromCents(profile.tithesCents),
    Money.fromCents(offeringsTotalCents),
  )

  const expenseBreakdown = buildExpenseBreakdown(expenseBreakdownIndex)
  const isAggregated = profile.generatedFrom === 'aggregated_from_services'
  const offeringsCultoTotalCents = isAggregated
    ? profile.offeringsCultoCents
    : null
  const offeringsConstructionTotalCents = isAggregated
    ? profile.offeringsConstructionCents
    : null
  const offeringsOtherTotalCents = isAggregated
    ? profile.offeringsOtherCents
    : null

  await AppDataSource.query(`
    INSERT INTO "monthly_report"
      (id, month, year, previous_balance_cents, tithes_total_cents, offerings_total_cents,
       special_offering_total_cents, missions_offering_total_cents,
       offerings_culto_total_cents, offerings_construction_total_cents, offerings_other_total_cents,
       expense_breakdown, budget_quote_rate, budget_quote_amount_cents, generated_from)
    VALUES
      (gen_random_uuid(), ${month}, ${year}, ${previousBalanceCents}, ${profile.tithesCents}, ${offeringsTotalCents},
       ${profile.specialCents}, ${profile.missionsCents},
       ${offeringsCultoTotalCents ?? 'NULL'}, ${offeringsConstructionTotalCents ?? 'NULL'}, ${offeringsOtherTotalCents ?? 'NULL'},
       '${JSON.stringify(expenseBreakdown)}'::jsonb,
       ${cota.rate}, ${cota.amount.toCents()}, '${profile.generatedFrom}')
    ON CONFLICT (month, year) DO NOTHING;
  `)
}

/**
 * Lança os cultos "de verdade" do mês mais recente (3-5 WorshipService, cada
 * um com 2-4 dízimos e 1-3 despesas) e devolve os totais agregados — usados
 * para fechar o MonthlyReport desse mês com `generatedFrom:
 * 'aggregated_from_services'` de forma coerente com os lançamentos.
 */
async function seedCurrentMonthWorshipServices(
  monthYear: MonthYear,
  financialManagerId: string,
): Promise<Omit<MonthlyProfile, 'generatedFrom'>> {
  console.log(
    `Seeding ${CURRENT_MONTH_SERVICES.length} cultos de ${String(monthYear.month).padStart(2, '0')}/${monthYear.year} (mês mais recente, para paginação de lançamentos)...`,
  )

  let tithesCents = 0
  let offeringsCultoCents = 0
  let offeringsConstructionCents = 0
  let offeringsOtherCents = 0
  let specialCents = 0
  let missionsCents = 0

  for (const service of CURRENT_MONTH_SERVICES) {
    const serviceDate = `${monthYear.year}-${String(monthYear.month).padStart(2, '0')}-${String(service.day).padStart(2, '0')}`

    // eslint-disable-next-line no-await-in-loop -- seed sequencial, precisa do id de cada culto antes de lançar dízimos/despesas
    const [worshipService] = await AppDataSource.query(`
      INSERT INTO "worship_service"
        (id, service_date, offerings_culto_cents, offerings_special_cents, offerings_construction_cents, offerings_missions_cents, offerings_other_cents, created_by_id)
      VALUES (gen_random_uuid(), '${serviceDate}', ${service.offeringsCultoCents}, ${service.offeringsSpecialCents}, ${service.offeringsConstructionCents}, ${service.offeringsMissionsCents}, ${service.offeringsOtherCents}, '${financialManagerId}')
      RETURNING id;
    `)

    for (const tithe of service.tithes) {
      const roleValue = tithe.rol ? `'${tithe.rol}'` : 'NULL'
      // eslint-disable-next-line no-await-in-loop -- ver comentário acima
      await AppDataSource.query(`
        INSERT INTO "tithe_entry" (id, worship_service_id, donor_name, rol, amount_cents)
        VALUES (gen_random_uuid(), '${worshipService.id}', '${tithe.donorName}', ${roleValue}, ${tithe.amountCents});
      `)
      tithesCents += tithe.amountCents
    }

    for (const expense of service.expenses) {
      // eslint-disable-next-line no-await-in-loop -- ver comentário acima
      await AppDataSource.query(`
        INSERT INTO "service_expense" (id, worship_service_id, description, expense_date, amount_cents)
        VALUES (gen_random_uuid(), '${worshipService.id}', '${expense.description}', '${serviceDate}', ${expense.amountCents});
      `)
    }

    offeringsCultoCents += service.offeringsCultoCents
    offeringsConstructionCents += service.offeringsConstructionCents
    offeringsOtherCents += service.offeringsOtherCents
    specialCents += service.offeringsSpecialCents
    missionsCents += service.offeringsMissionsCents
  }

  return {
    tithesCents,
    offeringsCultoCents,
    offeringsConstructionCents,
    offeringsOtherCents,
    specialCents,
    missionsCents,
  }
}

/**
 * 12 meses seguidos de MonthlyReport fechados (histórico do dashboard) — os
 * 11 primeiros vêm de HISTORY_PROFILES, o 12º (mês mais recente) é agregado
 * a partir dos WorshipService lançados em seedCurrentMonthWorshipServices.
 */
async function seedFinanceiroHistory(): Promise<void> {
  console.log(
    'Seeding histórico financeiro de 12 meses (gráfico de tendência do dashboard)...',
  )

  const [financialManagerRow] = await AppDataSource.query(
    `SELECT id FROM "user" WHERE role = 'financial_manager' LIMIT 1`,
  )
  if (!financialManagerRow) {
    throw new Error(
      'Seed de usuários não criou um financial_manager — rode seedUsers() antes.',
    )
  }
  const financialManagerId: string = financialManagerRow.id

  const months = last12Months()
  let previousBalanceCents = centsFromReais(5_000)

  for (const [i, profile] of HISTORY_PROFILES.entries()) {
    const monthYear = months[i]
    if (!monthYear) {
      throw new Error(
        `last12Months() não cobre o índice ${i} esperado por HISTORY_PROFILES.`,
      )
    }
    const { month, year } = monthYear
    // eslint-disable-next-line no-await-in-loop -- saldo anterior de cada mês depende do fechamento do mês anterior
    await insertMonthlyReport({
      month,
      year,
      previousBalanceCents,
      profile,
      expenseBreakdownIndex: i,
    })
    previousBalanceCents = closingBalanceCents(previousBalanceCents, profile, i)
  }

  const currentMonth = months[11]
  if (!currentMonth) {
    throw new Error('last12Months() precisa retornar exatamente 12 meses.')
  }
  const aggregated = await seedCurrentMonthWorshipServices(
    currentMonth,
    financialManagerId,
  )
  await insertMonthlyReport({
    month: currentMonth.month,
    year: currentMonth.year,
    previousBalanceCents,
    profile: { ...aggregated, generatedFrom: 'aggregated_from_services' },
    expenseBreakdownIndex: 11,
  })
}

async function seed(): Promise<void> {
  // Guard mais importante deste arquivo — roda antes de QUALQUER coisa,
  // inclusive antes de abrir conexão com o banco. Sem exceção, sem flag que
  // faça bypass (nem --reset).
  assertNotProduction()

  const reset = process.argv.includes('--reset')

  await AppDataSource.initialize()

  if (reset) {
    console.log('--reset: truncando tabelas de domínio antes de repopular...')
    await AppDataSource.query(
      `TRUNCATE TABLE ${DOMAIN_TABLES.map((table) => `"${table}"`).join(', ')} CASCADE;`,
    )
  }

  await seedUsers()
  await seedContent()
  await seedFinanceiroBaseline()
  await seedFinanceiroHistory()

  console.log('Seed concluído.')
  await AppDataSource.destroy()
}

seed().catch((err) => {
  console.error('Erro ao rodar seed:', err)
  process.exit(1)
})
