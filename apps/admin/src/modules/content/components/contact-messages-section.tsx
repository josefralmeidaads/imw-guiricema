import type { ContactMessage } from '@imw/shared'
import {
  Badge,
  Button,
  Card,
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
import { Check, Mail } from 'lucide-react'

import { useContactMessages } from '../hooks/use-contact-messages'
import { ContactMessageStatusBadge } from './post-badges'

const ICON_BUTTON_CLASS = 'h-7 w-7 rounded-md shadow-sm hover:shadow-md'
const ICON_BUTTON_SUCCESS_CLASS = `${ICON_BUTTON_CLASS} hover:border-success/40 hover:bg-success/10 hover:text-success`

/** Primeiros ~80 caracteres da mensagem + reticências — mesmo corte de
 * `truncateContent` em `comment-moderation-section.tsx`. */
export function truncateMessage(content: string, maxLength = 80): string {
  if (content.length <= maxLength) return content
  return `${content.slice(0, maxLength).trimEnd()}…`
}

function formatMessageDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function ContactMessagesTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-40" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-56" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-4 w-14" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

/**
 * Seção "Mensagens de contato" — inbox do formulário público "Planeje sua
 * visita" (ver apps/api/src/modules/contact e specs/site-contact-form.md).
 * Sem filtro/paginação/exclusão/resposta nesta primeira versão — só listar
 * e marcar como lida (fora de escopo por decisão explícita da spec).
 */
export function ContactMessagesSection() {
  const contactMessages = useContactMessages()

  const handleMarkAsRead = (message: ContactMessage): void => {
    void contactMessages.markAsRead(message)
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-ink">
            Mensagens de contato
          </h2>
          {contactMessages.newCount > 0 ? (
            <Badge variant="warning">
              {contactMessages.newCount} nova
              {contactMessages.newCount > 1 ? 's' : ''}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted">
          Mensagens enviadas pelo formulário &quot;Planeje sua visita&quot; do
          site.
        </p>
      </div>

      <Card>
        {contactMessages.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar as mensagens"
            description="Ocorreu um erro ao buscar as mensagens de contato. Tente novamente."
            onRetry={contactMessages.reload}
          />
        ) : contactMessages.status === 'success' &&
          contactMessages.messages.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="Nenhuma mensagem de contato"
            description="Mensagens enviadas pelo formulário do site aparecem aqui."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Mensagem</TableHead>
                <TableHead>Enviada em</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            {contactMessages.status === 'loading' ? (
              <ContactMessagesTableSkeleton />
            ) : (
              <TableBody>
                {contactMessages.messages.map((message) => (
                  <TableRow key={message.id}>
                    <TableCell className="font-medium text-ink">
                      {message.name}
                    </TableCell>
                    <TableCell className="text-muted">
                      {message.email}
                    </TableCell>
                    <TableCell className="text-muted">
                      {truncateMessage(message.message)}
                    </TableCell>
                    <TableCell className="text-muted">
                      {formatMessageDate(message.createdAt)}
                    </TableCell>
                    <TableCell>
                      <ContactMessageStatusBadge status={message.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        {message.status === 'new' ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleMarkAsRead(message)}
                            aria-label={`Marcar mensagem de ${message.name} como lida`}
                            className={ICON_BUTTON_SUCCESS_CLASS}
                          >
                            <Check
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            )}
          </Table>
        )}
      </Card>
    </section>
  )
}
