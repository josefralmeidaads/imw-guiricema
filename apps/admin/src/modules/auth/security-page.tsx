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

import { Breadcrumbs } from '../../components/breadcrumbs'
import { DeleteWebauthnCredentialDialog } from './components/delete-webauthn-credential-dialog'
import { RegisterWebauthnCredentialSheet } from './components/register-webauthn-credential-sheet'
import { useWebauthnCredentials } from './hooks/use-webauthn-credentials'

// window.PublicKeyCredential existe = o navegador suporta WebAuthn (mesma
// checagem de login-page.tsx) — sem suporte, nem faz sentido oferecer
// "Cadastrar este dispositivo".
const supportsWebauthn =
  typeof window !== 'undefined' && 'PublicKeyCredential' in window

const MODULE_ACCENT_COLOR = '#0891B2'

/** Remover dispositivo é reversível (basta cadastrar de novo) — mesma forma
 *  `h-7 w-7 rounded-md` estabelecida em `users-page.tsx` (Fase 5, ação
 *  "Excluir" soft): vermelho só no hover, nunca em repouso. Reusada entre a
 *  tabela desktop e o card mobile abaixo. */
const ICON_BUTTON_DANGER_CLASS =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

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

/** Dispositivo (avatar circular + apelido) — mesma forma no cabeçalho da
 *  linha (tabela desktop) e no card mobile. */
function CredentialDeviceLabel({ label }: { label: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-ink"
      >
        <Fingerprint size={16} strokeWidth={1.75} />
      </span>
      <span className="truncate">{label}</span>
    </div>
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
            <Skeleton className="ml-auto h-7 w-7" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

function CredentialsMobileSkeletonList() {
  return (
    <>
      {Array.from({ length: 2 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
        <div
          key={index}
          className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-4 w-56" />
        </div>
      ))}
    </>
  )
}

/**
 * Segurança da PRÓPRIA conta — login biométrico (WebAuthn/Passkeys, ver
 * specs/webauthn-biometric-login.md e a skill webauthn-passkeys). Acessível
 * a qualquer role autenticado (diferente de /usuarios, que é
 * super_admin-only): cada pessoa só vê/mexe nas próprias credenciais, nunca
 * nas de outra conta — o backend já reforça isso via request.user.id.
 *
 * `Breadcrumbs` (Fase 5 do redesign shadcn.io) segue o mesmo padrão de
 * `users-page.tsx`/`content-page.tsx`: renderizado pelo CONTEÚDO da página,
 * não pelo `DashboardLayout`.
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
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Segurança' }]}
      />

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
            className="h-10 rounded-lg px-4 py-0 shadow-sm"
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
          <>
            {/* Desktop: tabela completa. Mobile (<md): cards empilhados —
             * mesmo padrão de `users-page.tsx`/`posts-section.tsx` (Fase 5),
             * evitando uma tabela de 4 colunas com scroll horizontal
             * ilegível em telas pequenas (ver specs/data-tables.md). */}
            <div className="hidden md:block">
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
                          <CredentialDeviceLabel label={credential.label} />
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
                              className={ICON_BUTTON_DANGER_CLASS}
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
            </div>

            <div className="flex flex-col gap-3 p-4 md:hidden">
              {status === 'loading' ? (
                <CredentialsMobileSkeletonList />
              ) : (
                credentials.map((credential) => (
                  <div
                    key={credential.id}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <CredentialDeviceLabel label={credential.label} />
                      <button
                        type="button"
                        onClick={() => setCredentialToDelete(credential)}
                        aria-label={`Remover ${credential.label}`}
                        className={ICON_BUTTON_DANGER_CLASS}
                      >
                        <Trash2
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-2 text-sm">
                      <div className="flex flex-col">
                        <span className="text-xs text-muted">
                          Cadastrado em
                        </span>
                        <span className="text-ink">
                          {formatDate(credential.createdAt)}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-muted">Último uso</span>
                        <span className="text-ink">
                          {formatLastUsed(credential.lastUsedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
