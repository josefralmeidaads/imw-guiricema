import { FileText } from 'lucide-react'

/** Placeholder — CRUD de posts/eventos/carousel é uma rodada futura (ver
 * src/modules/content/CLAUDE.md). Este componente só existe pra a rota e o
 * `RoleGuard` (`content_admin`/`super_admin`) terem algo real pra proteger. */
export function ContentPlaceholderPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-border bg-surface py-20 text-center">
      <FileText size={34} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
      <h2 className="text-base font-semibold text-ink">Módulo de conteúdo — em construção</h2>
      <p className="max-w-sm text-sm text-muted">
        CRUD de posts, eventos e carousel chega em uma próxima etapa.
      </p>
    </div>
  )
}
