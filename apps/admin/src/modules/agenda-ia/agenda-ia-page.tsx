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
  CardFooter,
  EmptyState,
  ErrorFallback,
  SectionCardHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@imw/ui-kit'
import {
  Bot,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users2,
} from 'lucide-react'
import { useState } from 'react'

import { Breadcrumbs } from '../../components/breadcrumbs'
import {
  listWhatsAppWebEventsGroupsRequest,
  type WhatsAppWebEventsGroup,
} from '../whatsapp-web-events/api'
import { WhatsAppWebEventsPairingCard } from '../whatsapp-web-events/components/whatsapp-web-events-pairing-card'
import { WhatsAppWebEventsStatusIndicator } from '../whatsapp-web-events/components/whatsapp-web-events-status-indicator'
import { useWhatsAppWebEventsStatus } from '../whatsapp-web-events/hooks/use-whatsapp-web-events-status'
import { AgendaApprovedSenderSheet } from './components/agenda-approved-sender-sheet'
import { useAgendaApprovedSenders } from './hooks/use-agenda-approved-senders'
import type { AgendaApprovedSenderDto } from './types'

const MODULE_ACCENT_COLOR = '#0EA5E9'

function e164ToPhoneInput(e164: string): string {
  const digits = e164.replace(/^\+55/, '')
  const ddd = digits.slice(0, 2)
  const firstDigit = digits.slice(2, 3)
  const middle = digits.slice(3, 7)
  const end = digits.slice(7, 11)
  let result = ''
  if (ddd) result += `(${ddd}`
  if (ddd.length === 2) result += ') '
  if (firstDigit) result += `${firstDigit} `
  if (middle) result += middle
  if (end) result += `-${end}`
  return result.trim()
}

function GroupDiscoverySection() {
  const [groups, setGroups] = useState<WhatsAppWebEventsGroup[] | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleList = async (): Promise<void> => {
    setIsLoading(true)
    try {
      const result = await listWhatsAppWebEventsGroupsRequest()
      setGroups(result)
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao listar grupos',
        description:
          'Confirme que o WhatsApp da Agenda IA está conectado e tente novamente.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="group overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
      <SectionCardHeader
        icon={ListChecks}
        accentColor={MODULE_ACCENT_COLOR}
        title="Descobrir o grupo monitorado"
        description='Liste os grupos deste número pra encontrar o JID de "I. M.W.C.G Informativo" e colar em WHATSAPP_AGENDA_IA_GROUP_ID no .env do servidor — a automação não escuta nenhum grupo até isso ser configurado.'
      />
      <div className="flex flex-col gap-3 p-4 pt-0">
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleList()}
          disabled={isLoading}
          className="w-fit rounded-lg shadow-sm transition-all hover:shadow-md"
        >
          <RefreshCw
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={isLoading ? 'animate-spin' : undefined}
          />
          {isLoading ? 'Listando…' : 'Listar grupos'}
        </Button>

        {groups !== null ? (
          groups.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhum grupo encontrado — confirme que este número já participa do
              grupo &quot;I. M.W.C.G Informativo&quot;.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {groups.map((group) => (
                <li
                  key={group.id}
                  className="flex flex-col gap-0.5 rounded-lg border border-border bg-subtle p-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium text-ink">{group.name}</span>
                  <code className="select-all text-xs text-muted">
                    {group.id}
                  </code>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </Card>
  )
}

function ApprovedSendersTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-40" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-7 w-16" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

/**
 * Escopo desta tela (ver specs/agenda-whatsapp-ia-eventos.md): pareamento
 * WhatsApp da 3ª sessão isolada (Agenda IA, nunca Mídia/Louvor) + CRUD de
 * remetentes autorizados. RBAC: `content_admin`/`super_admin` (RoleGuard em
 * router.tsx) — mesmo grupo que já pode editar `agenda_approved_sender`
 * (ver decisão confirmada 2026-07-17, item 3 do spec).
 */
export function AgendaIaPage() {
  const { senders, status, reload, createSender, updateSender, deleteSender } =
    useAgendaApprovedSenders()
  const {
    status: whatsAppWebStatus,
    qrCode: whatsAppWebQrCode,
    reconnect: reconnectWhatsAppWeb,
    isReconnecting: isReconnectingWhatsAppWeb,
    disconnect: disconnectWhatsAppWeb,
    isDisconnecting: isDisconnectingWhatsAppWeb,
  } = useWhatsAppWebEventsStatus(true)

  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingSender, setEditingSender] =
    useState<AgendaApprovedSenderDto | null>(null)
  const [senderToDelete, setSenderToDelete] =
    useState<AgendaApprovedSenderDto | null>(null)

  const handleOpenCreate = (): void => {
    setEditingSender(null)
    setIsSheetOpen(true)
  }

  const handleOpenEdit = (sender: AgendaApprovedSenderDto): void => {
    setEditingSender(sender)
    setIsSheetOpen(true)
  }

  const handleConfirmDelete = async (): Promise<void> => {
    if (!senderToDelete) return
    try {
      await deleteSender(senderToDelete.id)
    } finally {
      setSenderToDelete(null)
    }
  }

  const headerDescription =
    status === 'loading'
      ? 'Carregando remetentes…'
      : status === 'error'
        ? 'Não foi possível carregar os remetentes autorizados.'
        : senders.length > 0
          ? `${senders.length} remetente(s) autorizado(s).`
          : 'Nenhum remetente autorizado ainda.'

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Agenda IA' }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Agenda IA</h2>
          <p className="text-sm text-muted">
            Interpreta flyers e mensagens do grupo monitorado por IA e notifica
            pra aprovar antes de publicar como evento.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WhatsAppWebEventsStatusIndicator
            status={whatsAppWebStatus}
            onReconnect={() => void reconnectWhatsAppWeb()}
            isReconnecting={isReconnectingWhatsAppWeb}
            onDisconnect={() => void disconnectWhatsAppWeb()}
            isDisconnecting={isDisconnectingWhatsAppWeb}
          />
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-10 rounded-lg px-4 py-0 shadow-sm"
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            Novo remetente
          </Button>
        </div>
      </div>

      <WhatsAppWebEventsPairingCard
        status={whatsAppWebStatus}
        qrCode={whatsAppWebQrCode}
      />

      <GroupDiscoverySection />

      <Card className="group overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
        <SectionCardHeader
          icon={Users2}
          accentColor={MODULE_ACCENT_COLOR}
          title="Remetentes autorizados"
          description={headerDescription}
        />

        {status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os remetentes"
            description="Ocorreu um erro ao buscar a lista. Tente novamente."
            onRetry={reload}
          />
        ) : status === 'success' && senders.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="Nenhum remetente autorizado ainda"
            description='Só mensagens de remetentes cadastrados aqui, dentro do grupo "I. M.W.C.G Informativo", viram candidatas a evento pela IA.'
          />
        ) : (
          <div className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              {status === 'loading' ? (
                <ApprovedSendersTableSkeleton />
              ) : (
                <TableBody>
                  {senders.map((sender) => (
                    <TableRow key={sender.id}>
                      <TableCell className="font-medium text-ink">
                        {sender.label}
                      </TableCell>
                      <TableCell className="text-muted">
                        {e164ToPhoneInput(sender.phone)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={sender.isActive ? 'success' : 'neutral'}
                        >
                          {sender.isActive ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Editar ${sender.label}`}
                            onClick={() => handleOpenEdit(sender)}
                            className="h-7 w-7 rounded-md shadow-sm transition-all hover:shadow-md"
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
                            aria-label={`Remover ${sender.label}`}
                            onClick={() => setSenderToDelete(sender)}
                            className="h-7 w-7 rounded-md shadow-sm transition-all hover:shadow-md"
                          >
                            <Trash2
                              size={16}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              )}
            </Table>
          </div>
        )}
        {status === 'success' && senders.length > 0 ? (
          <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink">
            <Users2 size={14} strokeWidth={1.75} aria-hidden="true" />
            {senders.filter((sender) => sender.isActive).length} ativo(s) de{' '}
            {senders.length} no total.
          </CardFooter>
        ) : null}
      </Card>

      <AgendaApprovedSenderSheet
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        editingSender={editingSender}
        createSender={createSender}
        updateSender={updateSender}
      />

      <AlertDialog
        open={senderToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setSenderToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover remetente autorizado?</AlertDialogTitle>
            <AlertDialogDescription>
              {senderToDelete
                ? `Mensagens de "${senderToDelete.label}" (${e164ToPhoneInput(senderToDelete.phone)}) deixam de virar candidatas a evento. Pode ser cadastrado de novo a qualquer momento.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
