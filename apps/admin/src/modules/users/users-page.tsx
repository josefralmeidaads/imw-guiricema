import type { UserRole } from '@imw/shared'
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
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@imw/ui-kit'
import {
  Camera,
  Clock,
  FileText,
  HandCoins,
  KeyRound,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserRoundX,
  Users,
  UserX,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'

import { useAuth } from '../auth/auth-context'
import { ChangePasswordSheet } from './components/change-password-sheet'
import { CreateUserSheet } from './components/create-user-sheet'
import { EditUserProfileSheet } from './components/edit-user-profile-sheet'
import { HardDeleteUserDialog } from './components/hard-delete-user-dialog'
import { useUsers } from './hooks/use-users'
import { e164ToPhoneInput } from './lib/phone-mask'
import type { AdminUserDto } from './types'

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'content_admin', label: 'Admin de conteúdo' },
  { value: 'financial_manager', label: 'Tesouraria' },
  { value: 'super_admin', label: 'Super admin' },
  { value: 'user_music', label: 'Mídia' },
]

/** Acento único da tela (header do card de usuários) — ciano, ainda não usado
 *  por nenhum outro módulo do admin (escalacoes = indigo, financeiro =
 *  azul/verde/vermelho/âmbar) — dá identidade visual própria à tela de
 *  Usuários, no mesmo espírito do "capricho" pedido comparando com a tela de
 *  Escala (ver midia-schedule-table.tsx). */
const MODULE_ACCENT_COLOR = '#0891B2'

/** Uma cor por perfil de acesso — dá identidade visual imediata ao badge de
 *  perfil na tabela, reaproveitando intencionalmente cores já usadas em
 *  outros módulos com o mesmo significado: âmbar = destaque/nível mais alto
 *  (mesma cor de HIGHLIGHT_ACCENT_COLOR em financeiro), azul = neutro/
 *  administrativo (mesma cor de NEUTRAL_ACCENT_COLOR em financeiro), verde =
 *  financeiro (mesma cor de INCOME_ACCENT_COLOR), roxo = mídia (mesma cor de
 *  FUNCTION_ACCENT_COLORS.media_stories em escalacoes) — nunca uma paleta
 *  nova sem relação com o resto do admin. */
const ROLE_ACCENT_COLORS: Record<UserRole, string> = {
  super_admin: '#D97706',
  content_admin: '#2563EB',
  financial_manager: '#16A34A',
  user_music: '#9333EA',
}

const ROLE_ICONS: Record<UserRole, typeof ShieldCheck> = {
  super_admin: ShieldCheck,
  content_admin: FileText,
  financial_manager: HandCoins,
  user_music: Camera,
}

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Nunca acessou'
  return new Date(iso).toLocaleString('pt-BR')
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/**
 * Header padronizado do card de dado — ícone em caixa de acento + título +
 * descrição, com divisor entre o bloco do título e a descrição (ver skill
 * `shadcn-dashboard-conventions`, checklist "Título vs. subtítulo do card").
 * Mesmo padrão visual de modules/escalacoes/components/section-card-header.tsx
 * e do SectionCardHeader local de
 * modules/financeiro/components/dashboard-section.tsx — definido localmente
 * aqui (em vez de extraído) porque esta tela é o único consumidor no módulo.
 */
function SectionCardHeader({
  icon: Icon,
  accentColor,
  title,
  description,
}: {
  icon: typeof Users
  accentColor: string
  title: string
  description: ReactNode
}) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-2.5 border-b border-border pb-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <CardDescription className="pt-2">{description}</CardDescription>
    </CardHeader>
  )
}

function UsersTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-48" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-8 w-40" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

/**
 * Só acessível a super_admin (RoleGuard allow={['super_admin']} em router.tsx
 * — super_admin sempre passa em qualquer RoleGuard mesmo assim). Aprova
 * cadastros pendentes (role: null), reatribui roles existentes, troca a
 * senha de outro usuário e exclui/reativa usuários (soft delete via
 * isActive — ver specs/exclusao-usuario-admin.md) ou remove por completo
 * (irreversível — ver specs/exclusao-completa-usuario.md).
 */
export function UsersPage() {
  const { user: loggedInUser } = useAuth()
  const {
    users,
    status,
    reload,
    updateRole,
    createUser,
    updateProfile,
    deleteUser,
    reactivateUser,
    updatePassword,
    hardDeleteUser,
  } = useUsers()
  const [isCreateSheetOpen, setIsCreateSheetOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AdminUserDto | null>(null)
  const [userToDelete, setUserToDelete] = useState<AdminUserDto | null>(null)
  const [passwordUser, setPasswordUser] = useState<AdminUserDto | null>(null)
  const [userToHardDelete, setUserToHardDelete] = useState<AdminUserDto | null>(
    null,
  )

  const handleRoleChange = (id: string, role: UserRole): void => {
    void updateRole(id, role)
  }

  const handleConfirmDelete = async (): Promise<void> => {
    if (!userToDelete) return
    try {
      await deleteUser(userToDelete.id)
    } finally {
      setUserToDelete(null)
    }
  }

  const handleReactivate = (id: string): void => {
    void reactivateUser(id)
  }

  const pendingCount = users.filter((user) => user.role === null).length
  const inactiveCount = users.filter((user) => !user.isActive).length
  const activeCount = users.length - inactiveCount

  const headerDescription =
    status === 'loading'
      ? 'Carregando usuários…'
      : status === 'error'
        ? 'Não foi possível carregar os usuários.'
        : users.length > 0
          ? `${users.length} usuário(s) cadastrado(s)${pendingCount > 0 ? `, ${pendingCount} pendente(s) de aprovação` : ''}.`
          : 'Nenhum usuário cadastrado ainda.'

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Usuários</h2>
          <p className="text-sm text-muted">
            Aprove cadastros pendentes e gerencie o perfil de acesso de cada
            usuário.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setIsCreateSheetOpen(true)}
          className="rounded-lg shadow-sm"
        >
          <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo usuário
        </Button>
      </div>

      <CreateUserSheet
        open={isCreateSheetOpen}
        onOpenChange={setIsCreateSheetOpen}
        createUser={createUser}
      />

      <EditUserProfileSheet
        user={editingUser}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null)
        }}
        updateProfile={updateProfile}
      />

      <ChangePasswordSheet
        user={passwordUser}
        onOpenChange={(open) => {
          if (!open) setPasswordUser(null)
        }}
        updatePassword={updatePassword}
      />

      <HardDeleteUserDialog
        user={userToHardDelete}
        onOpenChange={(open) => {
          if (!open) setUserToHardDelete(null)
        }}
        hardDeleteUser={hardDeleteUser}
      />

      <Card className="overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
        <SectionCardHeader
          icon={Users}
          accentColor={MODULE_ACCENT_COLOR}
          title="Usuários cadastrados"
          description={headerDescription}
        />
        {status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os usuários"
            description="Ocorreu um erro ao buscar a lista de usuários. Tente novamente."
            onRetry={reload}
          />
        ) : status === 'success' && users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nenhum usuário cadastrado ainda"
            description="Assim que alguém se cadastrar (local ou via Google), a conta aparecerá aqui para aprovação."
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Perfil</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              {status === 'loading' ? (
                <UsersTableSkeleton />
              ) : (
                <TableBody>
                  {users.map((user) => {
                    const RoleIcon = user.role ? ROLE_ICONS[user.role] : null
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium text-ink">
                          <div className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink"
                            >
                              {initialsOf(user.name)}
                            </span>
                            {user.name}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted">
                          {user.email}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {user.role === null ? (
                              <Badge variant="warning">
                                <Clock
                                  size={14}
                                  strokeWidth={1.75}
                                  className="mr-1 inline-block"
                                  aria-hidden="true"
                                />
                                Pendente
                              </Badge>
                            ) : (
                              <Badge
                                className="rounded-full"
                                style={{
                                  backgroundColor: `${ROLE_ACCENT_COLORS[user.role]}1F`,
                                  color: ROLE_ACCENT_COLORS[user.role],
                                }}
                              >
                                {RoleIcon ? (
                                  <RoleIcon
                                    size={14}
                                    strokeWidth={1.75}
                                    className="mr-1 inline-block"
                                    aria-hidden="true"
                                  />
                                ) : null}
                                {ROLE_OPTIONS.find(
                                  (option) => option.value === user.role,
                                )?.label ?? user.role}
                              </Badge>
                            )}
                            {!user.isActive ? (
                              <Badge variant="neutral">
                                <UserX
                                  size={14}
                                  strokeWidth={1.75}
                                  className="mr-1 inline-block"
                                  aria-hidden="true"
                                />
                                Inativo
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted">
                          {formatLastLogin(user.lastLoginAt)}
                        </TableCell>
                        <TableCell className="text-muted">
                          {user.phone ? e164ToPhoneInput(user.phone) : '—'}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Select
                              value={user.role ?? ''}
                              onValueChange={(value) =>
                                handleRoleChange(user.id, value as UserRole)
                              }
                              disabled={user.id === loggedInUser?.id}
                            >
                              <SelectTrigger
                                className="w-44"
                                aria-label={`Alterar perfil de ${user.name}`}
                              >
                                <SelectValue placeholder="Selecionar perfil" />
                              </SelectTrigger>
                              <SelectContent>
                                {ROLE_OPTIONS.map((option) => (
                                  <SelectItem
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <button
                              type="button"
                              onClick={() => setEditingUser(user)}
                              aria-label={`Editar contato de ${user.name}`}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md"
                            >
                              <Pencil
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPasswordUser(user)}
                              aria-label={`Trocar senha de ${user.name}`}
                              disabled={user.id === loggedInUser?.id}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <KeyRound
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </button>
                            {user.isActive ? (
                              <button
                                type="button"
                                onClick={() => setUserToDelete(user)}
                                aria-label={`Excluir ${user.name}`}
                                disabled={user.id === loggedInUser?.id}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border disabled:hover:bg-surface disabled:hover:text-ink"
                              >
                                <Trash2
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleReactivate(user.id)}
                                aria-label={`Reativar ${user.name}`}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-success/40 hover:bg-success/10 hover:text-success"
                              >
                                <RotateCcw
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setUserToHardDelete(user)}
                              aria-label={`Remover ${user.name} por completo`}
                              title="Remover por completo (irreversível)"
                              disabled={user.id === loggedInUser?.id}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-danger/40 bg-danger/10 text-danger shadow-sm transition-all hover:bg-danger/20 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-danger/10"
                            >
                              <UserRoundX
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              )}
            </Table>
            {status === 'success' && users.length > 0 ? (
              <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink">
                <UserCheck size={14} strokeWidth={1.75} aria-hidden="true" />
                {activeCount} usuário(s) ativo(s)
                {inactiveCount > 0
                  ? `, ${inactiveCount} inativo(s)`
                  : ''} de {users.length} no total.
              </CardFooter>
            ) : null}
          </>
        )}
      </Card>

      <AlertDialog
        open={userToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setUserToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              {userToDelete
                ? `"${userToDelete.name}" não vai mais conseguir acessar o sistema. A exclusão pode ser revertida a qualquer momento usando o botão "Reativar" nesta mesma lista.`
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
