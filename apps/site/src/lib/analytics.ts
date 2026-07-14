import { apiClient } from './api-client'

/**
 * Clique em elemento explícito (ver specs/site-analytics-instrumentation.md)
 * — fire-and-forget, sem `await` no handler de clique e com catch
 * silencioso: tracking nunca pode atrasar ou quebrar a ação principal do
 * clique (abrir modal, navegar, etc.). `label` é um identificador estável
 * por elemento (ex. 'news-card', 'hero-cta'), não o título dinâmico do post.
 */
export function trackClick(label: string): void {
  apiClient.post('/analytics/track-click', { path: '/', label }).catch(() => {})
}
