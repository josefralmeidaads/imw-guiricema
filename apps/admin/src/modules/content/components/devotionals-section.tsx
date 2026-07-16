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
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react'

import type { UseDevotionalsResult } from '../hooks/use-devotionals'
import { useContentUiStore } from '../store'
import { DevotionalFormSheet } from './devotional-form-sheet'

const ICON_BUTTON_CLASS =
  'h-7 w-7 shrink-0 rounded-md shadow-sm hover:shadow-md'

function DevotionalListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  )
}

interface DevotionalsSectionProps {
  devotionals: UseDevotionalsResult
}

/**
 * Seção "Devocionais" — cadastro real por trás do card "Mensagens" do
 * mini-widget da seção "Nossa essência" do site (ver
 * specs/site-v2-content-expansion.md, Fase 5a).
 */
export function DevotionalsSection({ devotionals }: DevotionalsSectionProps) {
  const openCreateDevotional = useContentUiStore(
    (state) => state.openCreateDevotional,
  )
  const openEditDevotional = useContentUiStore(
    (state) => state.openEditDevotional,
  )
  const devotionalToDelete = useContentUiStore(
    (state) => state.devotionalToDelete,
  )
  const requestDeleteDevotional = useContentUiStore(
    (state) => state.requestDeleteDevotional,
  )
  const cancelDeleteDevotional = useContentUiStore(
    (state) => state.cancelDeleteDevotional,
  )

  const handleConfirmDelete = async (): Promise<void> => {
    if (!devotionalToDelete) return
    try {
      await devotionals.deleteDevotional(devotionalToDelete)
    } finally {
      cancelDeleteDevotional()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Devocionais</h2>
          <p className="text-sm text-muted">
            Cadastre os versículos e reflexões sorteados no card
            &ldquo;Mensagens&rdquo; do site público.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateDevotional}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo devocional
        </Button>
      </div>

      <Card>
        {devotionals.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os devocionais"
            description="Ocorreu um erro ao buscar os devocionais. Tente novamente."
            onRetry={devotionals.reload}
          />
        ) : devotionals.status === 'loading' ? (
          <DevotionalListSkeleton />
        ) : devotionals.devotionals.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Nenhum devocional cadastrado ainda"
            description="Crie o primeiro devocional para que possa ser sorteado no site público."
            action={
              <Button type="button" onClick={openCreateDevotional}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeiro devocional
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2.5 p-4">
            {devotionals.devotionals.map((devotional) => (
              <div
                key={devotional.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {devotional.verseReference}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {devotional.verseText} ·{' '}
                    {devotional.isActive ? 'ativo' : 'inativo'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0">
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <Checkbox
                      checked={devotional.isActive}
                      onCheckedChange={() =>
                        void devotionals.toggleDevotionalActive(devotional)
                      }
                      aria-label={
                        devotional.isActive
                          ? `Desativar ${devotional.verseReference}`
                          : `Ativar ${devotional.verseReference}`
                      }
                    />
                    Ativo
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => openEditDevotional(devotional)}
                      aria-label={`Editar ${devotional.verseReference}`}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => requestDeleteDevotional(devotional)}
                      aria-label={`Excluir ${devotional.verseReference}`}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <DevotionalFormSheet
        createDevotional={devotionals.createDevotional}
        updateDevotional={devotionals.updateDevotional}
      />

      <AlertDialog
        open={devotionalToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteDevotional()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir devocional?</AlertDialogTitle>
            <AlertDialogDescription>
              {devotionalToDelete
                ? `"${devotionalToDelete.verseReference}" será removido permanentemente. Esta ação não pode ser desfeita.`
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
