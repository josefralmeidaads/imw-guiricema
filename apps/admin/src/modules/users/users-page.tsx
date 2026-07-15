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
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@imw/ui-kit'
import {
  Camera,
  Clock,
  FileText,
  HandCoins,
  KeyRound,
  MoreVertical,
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

import { Breadcrumbs } from '../../components/breadcrumbs'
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

/** Gatilho do menu de ações ("⋮") e botão "Remover por completo" — mesma
 *  forma usada em `midia-schedule-table.tsx` (Fase 4) e
 *  `posts-section.tsx`/`lancamentos-section.tsx` (Fase 5): `h-7 w-7
 *  rounded-md`, nunca mais o `h-10 w-10` antigo desta tela. Ícone-só, sempre
 *  em cima do `Button` do ui-kit (ver specs/admin-native-controls-to-shadcn.md,
 *  Fase 2) — o tamanho compacto vem de sobrepor `size="icon"` via className. */
const ICON_BUTTON_CLASS =
  'h-7 w-7 rounded-md shadow-sm transition-all hover:shadow-md'
/** "Remover por completo" fica com o fundo de perigo já visível (não só no
 *  hover) — é a única ação irreversível da tela, precisa se distinguir das
 *  demais mesmo em repouso (ver apps/admin/src/modules/users/CLAUDE.md,
 *  "Dois botões de exclusão — não confundir visualmente"). Base em
 *  `variant="destructive"` (hover-only por padrão) com o estado de repouso
 *  sobreposto via className. */
const ICON_BUTTON_DANGER_SOLID_CLASS =
  'h-7 w-7 rounded-md border-danger/40 bg-danger/10 text-danger shadow-sm transition-all hover:bg-danger/20 hover:shadow-md disabled:hover:bg-danger/10'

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

/** Avatar circular com iniciais — mesma forma no cabeçalho da linha (tabela
 *  desktop) e no card mobile. */
function UserAvatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink"
    >
      {initialsOf(name)}
    </span>
  )
}

function UserRoleBadges({ user }: { user: AdminUserDto }) {
  return (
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
          {(() => {
            const RoleIcon = ROLE_ICONS[user.role]
            return (
              <RoleIcon
                size={14}
                strokeWidth={1.75}
                className="mr-1 inline-block"
                aria-hidden="true"
              />
            )
          })()}
          {ROLE_OPTIONS.find((option) => option.value === user.role)?.label ??
            user.role}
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
  )
}

interface UserRoleSelectProps {
  user: AdminUserDto
  isSelf: boolean
  onRoleChange: (id: string, role: UserRole) => void
  className?: string
}

function UserRoleSelect({
  user,
  isSelf,
  onRoleChange,
  className,
}: UserRoleSelectProps) {
  return (
    <Select
      value={user.role ?? ''}
      onValueChange={(value) => onRoleChange(user.id, value as UserRole)}
      disabled={isSelf}
    >
      <SelectTrigger
        className={className}
        aria-label={`Alterar perfil de ${user.name}`}
      >
        <SelectValue placeholder="Selecionar perfil" />
      </SelectTrigger>
      <SelectContent>
        {ROLE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface UserRowIconActionsProps {
  user: AdminUserDto
  isSelf: boolean
  onEdit: (user: AdminUserDto) => void
  onChangePassword: (user: AdminUserDto) => void
  onDelete: (user: AdminUserDto) => void
  onReactivate: (id: string) => void
  onHardDelete: (user: AdminUserDto) => void
}

/**
 * Ações por linha/card (Fase 4 da migração pra shadcn/ui, ver
 * specs/admin-native-controls-to-shadcn.md) — extraído porque é reusado,
 * idêntico, na tabela desktop e no card mobile. As 3 ações de rotina
 * (editar contato, trocar senha, excluir/reativar) ficam colapsadas num
 * único `DropdownMenu` ("⋮") pra reduzir a poluição visual da linha.
 * "Remover por completo" fica FORA do menu, de propósito: os dois botões de
 * exclusão precisam continuar visualmente distintos o tempo todo (ver
 * apps/admin/src/modules/users/CLAUDE.md, "Dois botões de exclusão — não
 * confundir visualmente") — colapsar essa ação específica pra dentro do "⋮"
 * esconderia o único lembrete constante de que ela é irreversível, por isso
 * continua com o fundo de perigo já visível em repouso.
 */
function UserRowIconActions({
  user,
  isSelf,
  onEdit,
  onChangePassword,
  onDelete,
  onReactivate,
  onHardDelete,
}: UserRowIconActionsProps) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Mais ações"
            className={ICON_BUTTON_CLASS}
          >
            <MoreVertical size={18} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => onEdit(user)}>
            <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
            Editar contato
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => onChangePassword(user)}
            disabled={isSelf}
          >
            <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
            Trocar senha
          </DropdownMenuItem>
          {user.isActive ? (
            <DropdownMenuItem
              onClick={() => onDelete(user)}
              disabled={isSelf}
              destructive
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Excluir usuário
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => onReactivate(user.id)}>
              <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
              Reativar usuário
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex" tabIndex={0}>
            <Button
              type="button"
              variant="destructive"
              size="icon"
              onClick={() => onHardDelete(user)}
              aria-label={`Remover ${user.name} por completo`}
              disabled={isSelf}
              className={cn(
                ICON_BUTTON_DANGER_SOLID_CLASS,
                isSelf && 'pointer-events-none',
              )}
            >
              <UserRoundX size={18} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>Remover por completo (irreversível)</TooltipContent>
      </Tooltip>
    </div>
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
            <Skeleton className="ml-auto h-7 w-32" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

function UsersMobileSkeletonList() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
        <div
          key={index}
          className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </>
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
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Usuários' }]}
      />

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
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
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
            {/* Desktop: tabela completa. Mobile (<md): cards empilhados —
             * mesmo padrão de `posts-section.tsx`/`lancamentos-section.tsx`
             * (Fase 5) e `MidiaScheduleMobileList` (Fase 4), evitando uma
             * tabela de 6 colunas com scroll horizontal ilegível em telas
             * pequenas (ver specs/data-tables.md). */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Último acesso</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                {status === 'loading' ? (
                  <UsersTableSkeleton />
                ) : (
                  <TableBody>
                    {users.map((user) => {
                      const isSelf = user.id === loggedInUser?.id
                      return (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium text-ink">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar name={user.name} />
                              {user.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted">
                            {user.email}
                          </TableCell>
                          <TableCell>
                            <UserRoleBadges user={user} />
                          </TableCell>
                          <TableCell className="text-muted">
                            {formatLastLogin(user.lastLoginAt)}
                          </TableCell>
                          <TableCell className="text-muted">
                            {user.phone ? e164ToPhoneInput(user.phone) : '—'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-2">
                              <UserRoleSelect
                                user={user}
                                isSelf={isSelf}
                                onRoleChange={handleRoleChange}
                                className="w-44"
                              />
                              <UserRowIconActions
                                user={user}
                                isSelf={isSelf}
                                onEdit={setEditingUser}
                                onChangePassword={setPasswordUser}
                                onDelete={setUserToDelete}
                                onReactivate={handleReactivate}
                                onHardDelete={setUserToHardDelete}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                )}
              </Table>
            </div>

            <div className="flex flex-col gap-3 p-4 md:hidden">
              {status === 'loading' ? (
                <UsersMobileSkeletonList />
              ) : (
                users.map((user) => {
                  const isSelf = user.id === loggedInUser?.id
                  return (
                    <div
                      key={user.id}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={user.name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-ink">
                            {user.name}
                          </p>
                          <p className="truncate text-sm text-muted">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      <UserRoleBadges user={user} />

                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">
                            Último acesso
                          </span>
                          <span className="text-ink">
                            {formatLastLogin(user.lastLoginAt)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Telefone</span>
                          <span className="text-ink">
                            {user.phone ? e164ToPhoneInput(user.phone) : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 border-t border-border pt-2">
                        <UserRoleSelect
                          user={user}
                          isSelf={isSelf}
                          onRoleChange={handleRoleChange}
                        />
                        <UserRowIconActions
                          user={user}
                          isSelf={isSelf}
                          onEdit={setEditingUser}
                          onChangePassword={setPasswordUser}
                          onDelete={setUserToDelete}
                          onReactivate={handleReactivate}
                          onHardDelete={setUserToHardDelete}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </>
        )}
        {status === 'success' && users.length > 0 ? (
          <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink">
            <UserCheck size={14} strokeWidth={1.75} aria-hidden="true" />
            {activeCount} usuário(s) ativo(s)
            {inactiveCount > 0 ? `, ${inactiveCount} inativo(s)` : ''} de{' '}
            {users.length} no total.
          </CardFooter>
        ) : null}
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
    </div>
  )
}
