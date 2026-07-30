import type { PostEventCategory } from '../entities/posts-events.entities'

const EVENT_CATEGORIES: readonly PostEventCategory[] = [
  'culto',
  'encontro',
  'conferencia',
  'bazar',
  'escola-biblica',
  'outro',
]

export interface ParsedAgendaMessage {
  title: string
  description: string
  eventDate: Date
  eventLocation: string
  eventCategory: PostEventCategory
}

export type ParseAgendaMessageResult =
  { ok: true; data: ParsedAgendaMessage } | { ok: false; reason: string }

// Combining Diacritical Marks (U+0300–U+036F) — sobra depois de
// `.normalize('NFD')` separar uma letra acentuada em base + marca.
const COMBINING_DIACRITICS_REGEX = /[̀-ͯ]/g

/** Remove acentos e normaliza pra minúsculo — permite "Título"/"Titulo",
 *  "Categoria"/"categoria" etc. baterem com a mesma chave. */
function normalizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_REGEX, '')
    .trim()
    .toLowerCase()
}

/** `dd/mm/aaaa` (formato brasileiro, o que o grupo de WhatsApp realmente
 *  digita) — constrói em UTC de propósito, mesmo racional de
 *  `formatEventDate` em apps/site/src/lib/format-date.ts: `eventDate` é uma
 *  data "de calendário", sem significado de fuso, então nunca passa pelo
 *  fuso local. Rejeita datas que o `Date` "rolaria" sozinho (ex.: 31/02). */
function parseDate(raw: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim())
  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  const rolledOver =
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  if (rolledOver) return null

  return date
}

function isEventCategory(value: string): value is PostEventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value)
}

/**
 * Parser puro da automação de agenda por palavra-chave (ver
 * specs/site-v2-content-expansion.md, Fase 5c) — recebe o texto bruto de
 * uma mensagem de um grupo monitorado de WhatsApp e devolve os dados pra
 * criar um `Post`/`type: 'event'` (sempre como rascunho, nunca publicado
 * sozinho — quem decide isso é `ProcessAgendaWhatsAppMessageUseCase`, não
 * este parser). Formato estruturado esperado:
 *
 * ```
 * AGENDA:
 * Titulo: Bazar de Natal
 * Data: 20/12/2026
 * Local: Salão social
 * Categoria: bazar
 * Descricao: Venda de artesanato e comidas típicas.
 * ```
 *
 * Primeira linha precisa ser literalmente "AGENDA:" (case-insensitive) —
 * qualquer outra mensagem do grupo é ignorada silenciosamente por quem
 * chama este parser (não é uma "rejeição", é só conversa normal do grupo).
 * `Titulo`/`Data`/`Local` são obrigatórios; `Categoria` (default 'outro' se
 * ausente ou não bater um valor válido) e `Descricao` (default reaproveita
 * o título) são opcionais.
 */
export function parseAgendaWhatsAppMessage(
  body: string,
): ParseAgendaMessageResult {
  const lines = body.split('\n').map((line) => line.trim())
  const firstLine = lines[0]?.trim().toUpperCase()
  if (firstLine !== 'AGENDA:') {
    return { ok: false, reason: 'Mensagem não inicia com "AGENDA:"' }
  }

  const fields = new Map<string, string>()
  for (const line of lines.slice(1)) {
    const match = /^([^:]+):\s*(.*)$/.exec(line)
    if (!match) continue
    const key = normalizeKey(match[1] ?? '')
    const value = (match[2] ?? '').trim()
    if (key && value) fields.set(key, value)
  }

  const title = fields.get('titulo')
  if (!title) {
    return { ok: false, reason: 'Campo "Titulo" ausente ou vazio' }
  }

  const rawDate = fields.get('data')
  if (!rawDate) {
    return { ok: false, reason: 'Campo "Data" ausente' }
  }
  const eventDate = parseDate(rawDate)
  if (!eventDate) {
    return {
      ok: false,
      reason: `Campo "Data" inválido (esperado dd/mm/aaaa, recebido "${rawDate}")`,
    }
  }

  const eventLocation = fields.get('local')
  if (!eventLocation) {
    return { ok: false, reason: 'Campo "Local" ausente ou vazio' }
  }

  const rawCategory = fields.get('categoria')?.toLowerCase()
  const eventCategory: PostEventCategory =
    rawCategory && isEventCategory(rawCategory) ? rawCategory : 'outro'

  const description = fields.get('descricao') ?? title

  return {
    ok: true,
    data: { title, description, eventDate, eventLocation, eventCategory },
  }
}
