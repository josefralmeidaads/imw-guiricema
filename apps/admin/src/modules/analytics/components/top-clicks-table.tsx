import {
  Card,
  CardContent,
  EmptyState,
  ErrorFallback,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@imw/ui-kit'
import { Inbox, MousePointerClick } from 'lucide-react'

import type { UseTopClicksResult } from '../hooks/use-top-clicks'
import { CLICKS_ACCENT_COLOR } from '../lib/colors'
import { formatCount } from '../lib/format-count'
import { resolveViewState } from '../lib/view-state'
import { SectionCardHeader } from './section-card-header'

function TopClicksSkeleton() {
  return (
    <div className="flex flex-col gap-2 pt-4">
      {Array.from({ length: 5 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  )
}

export interface TopClicksTableProps {
  topClicks: UseTopClicksResult
}

/**
 * Ranking "mais clicado" (`path`/`label`/`clickCount`) de
 * `GET /analytics/top-clicks` — já vem ordenado desc pelo backend, nenhuma
 * ordenação client-side extra.
 */
export function TopClicksTable({ topClicks }: TopClicksTableProps) {
  const viewState = resolveViewState(
    topClicks.status,
    topClicks.rows.length === 0,
  )

  return (
    <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl">
      <SectionCardHeader
        icon={MousePointerClick}
        accentColor={CLICKS_ACCENT_COLOR}
        title="Mais clicado"
        description="Elementos com mais cliques registrados no período filtrado."
      />
      <CardContent className="pt-4">
        {viewState === 'skeleton' ? <TopClicksSkeleton /> : null}

        {viewState === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar o ranking de cliques"
            description="Ocorreu um erro ao buscar os dados de cliques do período. Tente novamente."
            onRetry={topClicks.reload}
          />
        ) : null}

        {viewState === 'empty' ? (
          <EmptyState
            icon={Inbox}
            title="Nenhum dado de tráfego no período selecionado"
          />
        ) : null}

        {viewState === 'ready' ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Elemento</TableHead>
                <TableHead>Página</TableHead>
                <TableHead className="text-right">Cliques</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topClicks.rows.map((row, index) => (
                // path+label não são garantidamente únicos sozinhos entre
                // linhas de dias diferentes já agregados pelo backend, mas o
                // par path+label é (um `label` só existe uma vez por `path`
                // no agregado retornado) — usa o índice como desempate
                // estável, mesmo critério de linhas de skeleton do projeto.
                <TableRow key={`${row.path}-${row.label}-${index}`}>
                  <TableCell className="text-ink">{row.label}</TableCell>
                  <TableCell className="text-muted">{row.path}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums text-ink">
                    {formatCount(row.clickCount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </CardContent>
    </Card>
  )
}
