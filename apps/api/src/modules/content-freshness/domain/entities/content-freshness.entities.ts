/**
 * Snapshot de "quão recente" é o conteúdo público do site (posts publicados +
 * itens de carousel) — ver specs/site-live-content-notification.md. Não tem
 * regra de cálculo própria além da comparação feita em
 * GetContentFreshnessUseCase; aqui é só o shape de dado.
 */
export interface ContentFreshness {
  /** null só no caso extremo de não existir nenhum post publicado nem imagem de carousel. */
  latestUpdatedAt: Date | null
}
