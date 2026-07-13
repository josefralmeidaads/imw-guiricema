import type { ScheduleFunction } from '../entities/escalacoes.entities'

/**
 * Labels em pt-BR reaproveitados por qualquer regra/use case que precise
 * exibir uma linha da escala pra gente (PDF individual, PDF consolidado,
 * mensagem de WhatsApp) — nunca duplicar estes mapas em mais de um lugar
 * (ver NotifyScheduleWhatsAppUseCase e NotifyFullScheduleWhatsAppUseCase).
 */
export const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

export const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Segunda',
  2: 'Terça',
  3: 'Quarta',
  4: 'Quinta',
  5: 'Sexta',
  6: 'Sábado',
}

export const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]
