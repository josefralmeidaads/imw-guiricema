import type { CreateUserDto, UpdateUserProfileDto, UserRole } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createUserRequest,
  fetchAdminUsers,
  updateUserProfileRequest,
  updateUserRoleRequest,
} from '../api'
import type { AdminUserDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseUsersResult {
  users: AdminUserDto[]
  status: FetchStatus
  reload: () => void
  updateRole: (id: string, role: UserRole) => Promise<void>
  createUser: (data: CreateUserDto) => Promise<AdminUserDto>
  updateProfile: (id: string, data: UpdateUserProfileDto) => Promise<void>
}

/** Busca única em `/admin/users` — mesmo padrão de usePosts (modules/content/hooks/use-posts.ts). */
export function useUsers(): UseUsersResult {
  const [users, setUsers] = useState<AdminUserDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminUsers()
      .then((data) => {
        setUsers(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // Sem try/catch genérico (diferente de updateRole/createPost): o erro mais
  // comum aqui é 409 (e-mail duplicado), que o CreateUserSheet trata como erro
  // de campo inline, não como toast genérico — precisa do AxiosError intacto.
  const createUser = useCallback(
    async (data: CreateUserDto): Promise<AdminUserDto> => {
      const created = await createUserRequest(data)
      setUsers((prev) => [created, ...prev])
      toast({
        title: 'Usuário criado',
        description: `${created.name} já pode entrar com as credenciais definidas.`,
      })
      return created
    },
    [],
  )

  const updateRole = useCallback(
    async (id: string, role: UserRole): Promise<void> => {
      try {
        const updated = await updateUserRoleRequest(id, { role })
        setUsers((prev) =>
          prev.map((user) => (user.id === id ? updated : user)),
        )
        toast({
          title: 'Perfil atualizado',
          description: `${updated.name} agora tem o perfil selecionado.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar perfil',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('update-user-role-failed')
      }
    },
    [],
  )

  const updateProfile = useCallback(
    async (id: string, data: UpdateUserProfileDto): Promise<void> => {
      try {
        const updated = await updateUserProfileRequest(id, data)
        setUsers((prev) =>
          prev.map((user) => (user.id === id ? updated : user)),
        )
        toast({
          title: 'Contato atualizado',
          description: `Telefone/gênero de ${updated.name} foram salvos.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar contato',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('update-user-profile-failed')
      }
    },
    [],
  )

  return { users, status, reload, updateRole, createUser, updateProfile }
}
