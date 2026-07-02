import { Wallet } from 'lucide-react'

/** Placeholder — import de planilha, lançamento manual e relatórios são uma
 * rodada futura (ver src/modules/financeiro/CLAUDE.md). Exportado como
 * `default` de propósito: é carregado via `React.lazy` no router, e só é
 * baixado quando o `RoleGuard` (`financial_manager`/`super_admin`) já deixou
 * passar — perfil errado nunca dispara o import (ver rbac-guard-checklist). */
export default function FinanceiroPlaceholderPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-border bg-surface py-20 text-center">
      <Wallet size={34} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
      <h2 className="text-base font-semibold text-ink">Módulo financeiro — em construção</h2>
      <p className="max-w-sm text-sm text-muted">
        Importação de planilha, lançamento manual e relatórios chegam em uma próxima etapa.
      </p>
    </div>
  )
}
