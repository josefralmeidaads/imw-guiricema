import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { Church, Pencil, Plus, Trash2 } from 'lucide-react'

import type { UseMinistriesResult } from '../hooks/use-ministries'
import { MINISTRY_ICON_COMPONENTS } from '../lib/ministry-icons'
import { useContentUiStore } from '../store'
import { MinistryFormSheet } from './ministry-form-sheet'

const ICON_BUTTON_CLASS =
  'h-7 w-7 shrink-0 rounded-md shadow-sm hover:shadow-md'

function MinistryListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
        >
          <Skeleton className="h-10 w-10 rounded-md" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  )
}

interface MinistriesSectionProps {
  ministries: UseMinistriesResult
}

/** Seção "Ministérios" — cadastro real por trás da seção "Conexões para
 * cada fase da vida" do site e da rota pública `/ministerios/:slug` (ver
 * specs/site-v2-content-expansion.md, Fase 2). Ordenação por `order` é
 * editada no formulário (sem drag-and-drop nesta primeira versão — volume
 * esperado é baixo, poucos ministérios cadastrados). */
export function MinistriesSection({ ministries }: MinistriesSectionProps) {
  const openCreateMinistry = useContentUiStore(
    (state) => state.openCreateMinistry,
  )
  const openEditMinistry = useContentUiStore((state) => state.openEditMinistry)
  const ministryToDelete = useContentUiStore((state) => state.ministryToDelete)
  const requestDeleteMinistry = useContentUiStore(
    (state) => state.requestDeleteMinistry,
  )
  const cancelDeleteMinistry = useContentUiStore(
    (state) => state.cancelDeleteMinistry,
  )

  const handleConfirmDelete = async (): Promise<void> => {
    if (!ministryToDelete) return
    try {
      await ministries.deleteMinistry(ministryToDelete)
    } finally {
      cancelDeleteMinistry()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Ministérios</h2>
          <p className="text-sm text-muted">
            Cadastre os ministérios exibidos no site público e em suas páginas
            próprias.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateMinistry}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo ministério
        </Button>
      </div>

      <Card>
        {ministries.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os ministérios"
            description="Ocorreu um erro ao buscar os ministérios. Tente novamente."
            onRetry={ministries.reload}
          />
        ) : ministries.status === 'loading' ? (
          <MinistryListSkeleton />
        ) : ministries.ministries.length === 0 ? (
          <EmptyState
            icon={Church}
            title="Nenhum ministério cadastrado ainda"
            description="Crie o primeiro ministério para que apareça no site público."
            action={
              <Button type="button" onClick={openCreateMinistry}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeiro ministério
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2.5 p-4">
            {ministries.ministries.map((ministry) => {
              const Icon = MINISTRY_ICON_COMPONENTS[ministry.icon]
              return (
                <div
                  key={ministry.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {ministry.coverImageUrl ? (
                      <img
                        src={ministry.coverImageUrl}
                        alt=""
                        className="h-10 w-10 flex-shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-info/50 to-ink/40">
                        <Icon
                          className="h-5 w-5 text-ink"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {ministry.name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        /ministerios/{ministry.slug} ·{' '}
                        {ministry.isActive ? 'ativo' : 'inativo'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <Checkbox
                        checked={ministry.isActive}
                        onCheckedChange={() =>
                          void ministries.toggleMinistryActive(ministry)
                        }
                        aria-label={
                          ministry.isActive
                            ? `Desativar ${ministry.name}`
                            : `Ativar ${ministry.name}`
                        }
                      />
                      Ativo
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => openEditMinistry(ministry)}
                        aria-label={`Editar ${ministry.name}`}
                        className={ICON_BUTTON_CLASS}
                      >
                        <Pencil
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => requestDeleteMinistry(ministry)}
                        aria-label={`Excluir ${ministry.name}`}
                        className={ICON_BUTTON_CLASS}
                      >
                        <Trash2
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <MinistryFormSheet
        createMinistry={ministries.createMinistry}
        updateMinistry={ministries.updateMinistry}
        nextOrder={ministries.ministries.length}
      />

      <AlertDialog
        open={ministryToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteMinistry()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir ministério?</AlertDialogTitle>
            <AlertDialogDescription>
              {ministryToDelete
                ? `"${ministryToDelete.name}" e sua página própria serão removidos permanentemente do site público. Esta ação não pode ser desfeita.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
