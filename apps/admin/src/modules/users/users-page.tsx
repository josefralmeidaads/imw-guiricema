import type { UserRole } from '@imw/shared'
import {
  Badge,
  Button,
  Card,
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
import { Pencil, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'

import { useAuth } from '../auth/auth-context'
import { CreateUserSheet } from './components/create-user-sheet'
import { EditUserProfileSheet } from './components/edit-user-profile-sheet'
import { useUsers } from './hooks/use-users'
import { e164ToPhoneInput } from './lib/phone-mask'
import type { AdminUserDto } from './types'

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'content_admin', label: 'Admin de conteúdo' },
  { value: 'financial_manager', label: 'Tesouraria' },
  { value: 'super_admin', label: 'Super admin' },
  { value: 'user_music', label: 'Mídia' },
]

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Nunca acessou'
  return new Date(iso).toLocaleString('pt-BR')
}

function UsersTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-40" />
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
 * cadastros pendentes (role: null) e reatribui roles existentes. Sem
 * exclusão de usuário (fora de escopo, ver specs/cadastro-usuario-google-oauth.md).
 */
export function UsersPage() {
  const { user: loggedInUser } = useAuth()
  const { users, status, reload, updateRole, createUser, updateProfile } =
    useUsers()
  const [isCreateSheetOpen, setIsCreateSheetOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AdminUserDto | null>(null)

  const handleRoleChange = (id: string, role: UserRole): void => {
    void updateRole(id, role)
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Usuários</h2>
          <p className="text-sm text-muted">
            Aprove cadastros pendentes e gerencie o perfil de acesso de cada
            usuário.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setIsCreateSheetOpen(true)}>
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

      <Card>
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
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium text-ink">
                      {user.name}
                    </TableCell>
                    <TableCell className="text-muted">{user.email}</TableCell>
                    <TableCell>
                      {user.role === null ? (
                        <Badge variant="warning">Pendente</Badge>
                      ) : (
                        <Badge variant="neutral">
                          {ROLE_OPTIONS.find(
                            (option) => option.value === user.role,
                          )?.label ?? user.role}
                        </Badge>
                      )}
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
                            size={16}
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
