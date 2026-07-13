import type { WebauthnCredentialSummaryDto } from '@imw/shared'
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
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
import { Fingerprint, ShieldCheck, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'

import { DeleteWebauthnCredentialDialog } from './components/delete-webauthn-credential-dialog'
import { RegisterWebauthnCredentialSheet } from './components/register-webauthn-credential-sheet'
import { useWebauthnCredentials } from './hooks/use-webauthn-credentials'

// window.PublicKeyCredential existe = o navegador suporta WebAuthn (mesma
// checagem de login-page.tsx) — sem suporte, nem faz sentido oferecer
// "Cadastrar este dispositivo".
const supportsWebauthn =
  typeof window !== 'undefined' && 'PublicKeyCredential' in window

const MODULE_ACCENT_COLOR = '#0891B2'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR')
}

function formatLastUsed(iso: string | null): string {
  if (!iso) return 'Nunca usado'
  return new Date(iso).toLocaleString('pt-BR')
}

/** Mesmo padrão visual de SectionCardHeader em modules/users/users-page.tsx — definido localmente aqui, único consumidor no módulo. */
function SectionCardHeader({
  title,
  description,
}: {
  title: string
  description: ReactNode
}) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-2.5 border-b border-border pb-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{
            backgroundColor: `${MODULE_ACCENT_COLOR}1F`,
            color: MODULE_ACCENT_COLOR,
          }}
          aria-hidden="true"
        >
          <ShieldCheck size={18} strokeWidth={1.75} />
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <CardDescription className="pt-2">{description}</CardDescription>
    </CardHeader>
  )
}

function CredentialsTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 2 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-40" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-8 w-8" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

/**
 * Segurança da PRÓPRIA conta — login biométrico (WebAuthn/Passkeys, ver
 * specs/webauthn-biometric-login.md e a skill webauthn-passkeys). Acessível
 * a qualquer role autenticado (diferente de /usuarios, que é
 * super_admin-only): cada pessoa só vê/mexe nas próprias credenciais, nunca
 * nas de outra conta — o backend já reforça isso via request.user.id.
 */
export function SecurityPage() {
  const { credentials, status, reload, registerCredential, deleteCredential } =
    useWebauthnCredentials()
  const [isRegisterSheetOpen, setIsRegisterSheetOpen] = useState(false)
  const [credentialToDelete, setCredentialToDelete] =
    useState<WebauthnCredentialSummaryDto | null>(null)

  const headerDescription =
    status === 'loading'
      ? 'Carregando dispositivos…'
      : status === 'error'
        ? 'Não foi possível carregar seus dispositivos.'
        : credentials.length > 0
          ? `${credentials.length} dispositivo(s) cadastrado(s) para login biométrico.`
          : 'Nenhum dispositivo cadastrado ainda.'

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Segurança</h2>
          <p className="text-sm text-muted">
            Gerencie os dispositivos cadastrados para entrar com digital, Face
            ID ou Windows Hello — biometria é sempre mais um método de login,
            nunca substitui e-mail e senha (nem Google).
          </p>
        </div>
        {supportsWebauthn ? (
          <Button
            type="button"
            onClick={() => setIsRegisterSheetOpen(true)}
            className="rounded-lg shadow-sm"
          >
            <Fingerprint size={18} strokeWidth={1.75} aria-hidden="true" />
            Cadastrar este dispositivo
          </Button>
        ) : null}
      </div>

      <RegisterWebauthnCredentialSheet
        open={isRegisterSheetOpen}
        onOpenChange={setIsRegisterSheetOpen}
        registerCredential={registerCredential}
      />

      <DeleteWebauthnCredentialDialog
        credential={credentialToDelete}
        onOpenChange={(open) => {
          if (!open) setCredentialToDelete(null)
        }}
        deleteCredential={deleteCredential}
      />

      <Card className="overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
        <SectionCardHeader
          title="Dispositivos com biometria cadastrada"
          description={headerDescription}
        />
        {status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar seus dispositivos"
            description="Ocorreu um erro ao buscar suas credenciais biométricas. Tente novamente."
            onRetry={reload}
          />
        ) : status === 'success' && credentials.length === 0 ? (
          <EmptyState
            icon={Fingerprint}
            title="Nenhum dispositivo cadastrado ainda"
            description={
              supportsWebauthn
                ? 'Cadastre este dispositivo para entrar com digital, Face ID ou Windows Hello, sem precisar digitar a senha.'
                : 'Este navegador não tem suporte a login biométrico (WebAuthn).'
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Cadastrado em</TableHead>
                <TableHead>Último uso</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            {status === 'loading' ? (
              <CredentialsTableSkeleton />
            ) : (
              <TableBody>
                {credentials.map((credential) => (
                  <TableRow key={credential.id}>
                    <TableCell className="font-medium text-ink">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-ink"
                        >
                          <Fingerprint size={16} strokeWidth={1.75} />
                        </span>
                        {credential.label}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted">
                      {formatDate(credential.createdAt)}
                    </TableCell>
                    <TableCell className="text-muted">
                      {formatLastUsed(credential.lastUsedAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setCredentialToDelete(credential)}
                          aria-label={`Remover ${credential.label}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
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
