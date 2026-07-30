import type { GceuLetterFileFormat } from '@imw/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { FileText, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import type { UseGceuLettersResult } from '../hooks/use-gceu-letters'
import { useContentUiStore } from '../store'
import type { GceuLetterDto } from '../types'
import { GceuLetterFormSheet } from './gceu-letter-form-sheet'
import { GceuSendWhatsAppDialog } from './gceu-send-whatsapp-dialog'

const ICON_BUTTON_CLASS =
  'h-7 w-7 shrink-0 rounded-md shadow-sm hover:shadow-md'

const FILE_FORMAT_LABEL: Record<GceuLetterFileFormat, string> = {
  word: 'Word',
  pdf: 'PDF',
}

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR')
}

function GceuLetterListSkeleton() {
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

interface GceuSectionProps {
  gceuLetters: UseGceuLettersResult
}

/**
 * Seção "Cartas Gceu" — cadastro real das cartas (Word/PDF) disponíveis pra
 * download no card "Cartas Gceu" do site e para envio por WhatsApp (canal
 * alternativo, whatsapp-web.js — ver specs/site-v2-content-expansion.md,
 * Fase 5b). Mirror estrutural de `devotionals-section.tsx`, com a adição do
 * botão de ação "Enviar WhatsApp" por linha, que abre
 * `GceuSendWhatsAppDialog` com estado próprio local (não é um Sheet de
 * edição, então não precisa de slot no Zustand global).
 */
export function GceuSection({ gceuLetters }: GceuSectionProps) {
  const openCreateGceuLetter = useContentUiStore(
    (state) => state.openCreateGceuLetter,
  )
  const openEditGceuLetter = useContentUiStore(
    (state) => state.openEditGceuLetter,
  )
  const gceuLetterToDelete = useContentUiStore(
    (state) => state.gceuLetterToDelete,
  )
  const requestDeleteGceuLetter = useContentUiStore(
    (state) => state.requestDeleteGceuLetter,
  )
  const cancelDeleteGceuLetter = useContentUiStore(
    (state) => state.cancelDeleteGceuLetter,
  )

  const [sendTarget, setSendTarget] = useState<GceuLetterDto | null>(null)

  const handleConfirmDelete = async (): Promise<void> => {
    if (!gceuLetterToDelete) return
    try {
      await gceuLetters.deleteLetter(gceuLetterToDelete)
    } finally {
      cancelDeleteGceuLetter()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Cartas Gceu</h2>
          <p className="text-sm text-muted">
            Cadastre os documentos disponíveis no card &ldquo;Cartas Gceu&rdquo;
            do site e envie por WhatsApp.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateGceuLetter}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Nova carta
        </Button>
      </div>

      <Card>
        {gceuLetters.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar as cartas"
            description="Ocorreu um erro ao buscar as cartas Gceu. Tente novamente."
            onRetry={gceuLetters.reload}
          />
        ) : gceuLetters.status === 'loading' ? (
          <GceuLetterListSkeleton />
        ) : gceuLetters.letters.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nenhuma carta cadastrada ainda"
            description="Crie a primeira carta para que possa ser baixada no site ou enviada por WhatsApp."
            action={
              <Button type="button" onClick={openCreateGceuLetter}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeira carta
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2.5 p-4">
            {gceuLetters.letters.map((letter) => (
              <div
                key={letter.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {letter.title}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 truncate text-xs text-muted">
                    <Badge variant="neutral">
                      {FILE_FORMAT_LABEL[letter.fileFormat]}
                    </Badge>
                    {letter.isActive ? 'ativo' : 'inativo'} ·{' '}
                    {formatCreatedAt(letter.createdAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0">
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <Checkbox
                      checked={letter.isActive}
                      onCheckedChange={() =>
                        void gceuLetters.toggleLetterActive(letter)
                      }
                      aria-label={
                        letter.isActive
                          ? `Desativar ${letter.title}`
                          : `Ativar ${letter.title}`
                      }
                    />
                    Ativo
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setSendTarget(letter)}
                      aria-label={`Enviar ${letter.title} por WhatsApp`}
                      className={ICON_BUTTON_CLASS}
                    >
                      <MessageCircle
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => openEditGceuLetter(letter)}
                      aria-label={`Editar ${letter.title}`}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => requestDeleteGceuLetter(letter)}
                      aria-label={`Excluir ${letter.title}`}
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

      <GceuLetterFormSheet
        createLetter={gceuLetters.createLetter}
        updateLetter={gceuLetters.updateLetter}
      />

      {sendTarget ? (
        <GceuSendWhatsAppDialog
          open={sendTarget !== null}
          onOpenChange={(open) => {
            if (!open) setSendTarget(null)
          }}
          letter={sendTarget}
        />
      ) : null}

      <AlertDialog
        open={gceuLetterToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteGceuLetter()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir carta?</AlertDialogTitle>
            <AlertDialogDescription>
              {gceuLetterToDelete
                ? `"${gceuLetterToDelete.title}" será removida permanentemente. Esta ação não pode ser desfeita.`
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
