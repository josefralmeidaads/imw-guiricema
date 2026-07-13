import type {
  CreateUserDto,
  UpdateUserPasswordDto,
  UpdateUserProfileDto,
  UserRole,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'

import {
  createUserRequest,
  deleteUserRequest,
  fetchAdminUsers,
  hardDeleteUserRequest,
  reactivateUserRequest,
  updateUserPasswordRequest,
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
  deleteUser: (id: string) => Promise<void>
  reactivateUser: (id: string) => Promise<void>
  updatePassword: (id: string, data: UpdateUserPasswordDto) => Promise<void>
  hardDeleteUser: (id: string) => Promise<void>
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

  // 400 aqui só acontece pelos guards de domínio de DeleteUserUseCase
  // (auto-exclusão bloqueada no front via botão desabilitado, mas o backend
  // valida de novo; e "último super_admin ativo") — mostra a mensagem que o
  // backend já manda pronta em vez de um texto genérico (ver
  // specs/exclusao-usuario-admin.md, critério "front mostra o erro").
  const deleteUser = useCallback(async (id: string): Promise<void> => {
    try {
      const updated = await deleteUserRequest(id)
      setUsers((prev) => prev.map((user) => (user.id === id ? updated : user)))
      toast({
        title: 'Usuário excluído',
        description: `${updated.name} não consegue mais acessar o sistema. A exclusão pode ser revertida em "Reativar".`,
      })
    } catch (error) {
      const backendMessage =
        axios.isAxiosError(error) && error.response?.status === 400
          ? (error.response?.data as { message?: unknown } | undefined)?.message
          : undefined
      const message =
        typeof backendMessage === 'string'
          ? backendMessage
          : 'Não foi possível excluir. Tente novamente.'
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir usuário',
        description: message,
      })
      throw new Error('delete-user-failed')
    }
  }, [])

  const reactivateUser = useCallback(async (id: string): Promise<void> => {
    try {
      const updated = await reactivateUserRequest(id)
      setUsers((prev) => prev.map((user) => (user.id === id ? updated : user)))
      toast({
        title: 'Usuário reativado',
        description: `${updated.name} já pode acessar o sistema novamente.`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao reativar usuário',
        description: 'Não foi possível reativar. Tente novamente.',
      })
      throw new Error('reactivate-user-failed')
    }
  }, [])

  const updatePassword = useCallback(
    async (id: string, data: UpdateUserPasswordDto): Promise<void> => {
      try {
        const updated = await updateUserPasswordRequest(id, data)
        toast({
          title: 'Senha atualizada',
          description: `A senha de ${updated.name} foi redefinida.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao trocar senha',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('update-user-password-failed')
      }
    },
    [],
  )

  // Diferente de deleteUser (soft): some da lista local, nunca fica com
  // badge "Inativo" — GET /admin/users também nunca mais devolve essa
  // pessoa (ver specs/exclusao-completa-usuario.md). O nome usado no toast
  // vem do estado local ANTES da chamada, porque a resposta do backend pode
  // já vir com o nome apagado (regra: só é preservado pra quem tinha acesso
  // ao financeiro).
  const hardDeleteUser = useCallback(
    async (id: string): Promise<void> => {
      const targetName = users.find((user) => user.id === id)?.name ?? 'Usuário'
      try {
        await hardDeleteUserRequest(id)
        setUsers((prev) => prev.filter((user) => user.id !== id))
        toast({
          title: 'Usuário removido por completo',
          description: `${targetName} foi removido do sistema e não pode mais ser recuperado.`,
        })
      } catch (error) {
        const backendMessage =
          axios.isAxiosError(error) && error.response?.status === 400
            ? (error.response?.data as { message?: unknown } | undefined)
                ?.message
            : undefined
        const message =
          typeof backendMessage === 'string'
            ? backendMessage
            : 'Não foi possível remover. Tente novamente.'
        toast({
          variant: 'destructive',
          title: 'Erro ao remover usuário',
          description: message,
        })
        throw new Error('hard-delete-user-failed')
      }
    },
    [users],
  )

  return {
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
  }
}
