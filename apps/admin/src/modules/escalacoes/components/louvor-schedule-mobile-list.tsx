import {
  Badge,
  Button,
  Checkbox,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@imw/ui-kit'
import {
  CalendarDays,
  ChevronDown,
  Pencil,
  Trash2,
  UserRoundX,
} from 'lucide-react'
import { useState } from 'react'

import { louvorSlotAccentColor } from '../lib/louvor-colors'
import {
  formatServiceDateBr,
  initialsOf,
  type LouvorDateGroup,
  louvorFunctionLabel,
} from '../lib/louvor-schedule-format'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'

function slotKeyOf(fn: string): string {
  return fn.startsWith('instrumental:') ? 'instrumental' : fn
}

function MobileCardSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3.5 shadow-sm">
      <Skeleton className="h-8 w-8 shrink-0 rounded-md" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-4 w-4 rounded-full" />
    </div>
  )
}

export interface LouvorScheduleMobileListProps {
  groups: LouvorDateGroup[]
  loading: boolean
  canEdit: boolean
  selectedIds: Set<string>
  toggleSelected: (id: string) => void
  allSelected: boolean
  someSelected: boolean
  toggleSelectAll: () => void
  openEdit: (assignment: LouvorScheduleAssignmentDto) => void
  requestDelete: (assignment: LouvorScheduleAssignmentDto) => void
}

/**
 * Sibling de midia-schedule-mobile-list.tsx -- equivalente responsivo de
 * `LouvorScheduleTable` em telas `< md`. Mesma fonte de dados/handlers, so' a
 * apresentacao muda.
 */
export function LouvorScheduleMobileList({
  groups,
  loading,
  canEdit,
  selectedIds,
  toggleSelected,
  allSelected,
  someSelected,
  toggleSelectAll,
  openEdit,
  requestDelete,
}: LouvorScheduleMobileListProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const toggleExpanded = (serviceDate: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(serviceDate)) next.delete(serviceDate)
      else next.add(serviceDate)
      return next
    })
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-2.5 p-3.5">
        {Array.from({ length: 4 }).map((_, index) => (
          // eslint-disable-next-line react/no-array-index-key -- cards de skeleton nao tem identidade propria
          <MobileCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5 p-3.5">
      {canEdit && groups.length > 0 ? (
        <div className="flex items-center justify-between gap-2 px-0.5 pb-1">
          <div className="flex items-center gap-2">
            <Checkbox
              checked={
                allSelected ? true : someSelected ? 'indeterminate' : false
              }
              onCheckedChange={toggleSelectAll}
              aria-label={
                allSelected
                  ? 'Limpar selecao'
                  : 'Selecionar todas as escalacoes'
              }
            />
            <span className="text-xs font-medium text-muted">
              {allSelected ? 'Limpar selecao' : 'Selecionar tudo'}
            </span>
          </div>
        </div>
      ) : null}

      {groups.map((group) => {
        const isExpanded = expanded.has(group.serviceDate)
        return (
          <div
            key={group.serviceDate}
            className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm"
          >
            <button
              type="button"
              onClick={() => toggleExpanded(group.serviceDate)}
              aria-expanded={isExpanded}
              className="flex w-full items-center justify-between gap-2 p-3.5 text-left transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2.5">
                <CalendarDays
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-ink">
                    {formatServiceDateBr(group.serviceDate)}
                  </p>
                  <p className="text-xs text-muted">
                    {group.rows.length} escalacao(oes)
                  </p>
                </div>
              </div>
              <ChevronDown
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className={`shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? 'rotate-180' : ''}`}
              />
            </button>

            {isExpanded ? (
              <div className="flex flex-col gap-3 border-t border-border p-3.5">
                {group.rows.map((assignment) => {
                  const accentColor = louvorSlotAccentColor(
                    slotKeyOf(assignment.function),
                  )
                  return (
                    <div
                      key={assignment.id}
                      className="flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink"
                        >
                          {initialsOf(assignment.userName)}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-ink">
                              {assignment.userName}
                            </span>
                            {assignment.userRemoved ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="flex shrink-0 cursor-help items-center">
                                    <UserRoundX
                                      size={14}
                                      strokeWidth={1.75}
                                      className="text-muted"
                                      aria-hidden="true"
                                    />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Usuario removido -- o nome exibido e&apos; um
                                  registro historico da escala
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Badge
                              className="rounded-full shadow-sm"
                              style={{
                                backgroundColor: `${accentColor}1F`,
                                color: accentColor,
                              }}
                            >
                              {louvorFunctionLabel(assignment.function)}
                            </Badge>
                            <Badge
                              className="rounded-full shadow-sm"
                              variant={
                                assignment.source === 'generated'
                                  ? 'info'
                                  : assignment.source === 'imported'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {assignment.source === 'generated'
                                ? 'Gerado'
                                : assignment.source === 'imported'
                                  ? 'Importado'
                                  : 'Manual'}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {canEdit ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Checkbox
                            checked={selectedIds.has(assignment.id)}
                            onCheckedChange={() =>
                              toggleSelected(assignment.id)
                            }
                            aria-label={`Selecionar escalacao de ${assignment.userName}`}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => openEdit(assignment)}
                            aria-label="Editar escalacao"
                            className="h-7 w-7 rounded-md shadow-sm"
                          >
                            <Pencil
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            onClick={() => requestDelete(assignment)}
                            aria-label="Excluir escalacao"
                            className="h-7 w-7 rounded-md shadow-sm"
                          >
                            <Trash2
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
