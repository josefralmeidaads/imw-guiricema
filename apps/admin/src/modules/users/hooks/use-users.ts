import type { UserRole } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'
import { fetchAdminUsers, updateUserRoleRequest } from '../api'
import type { AdminUserDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseUsersResult {
  users: AdminUserDto[]
  status: FetchStatus
  reload: () => void
  updateRole: (id: string, role: UserRole) => Promise<void>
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

  const updateRole = useCallback(async (id: string, role: UserRole): Promise<void> => {
    try {
      const updated = await updateUserRoleRequest(id, { role })
      setUsers((prev) => prev.map((user) => (user.id === id ? updated : user)))
      toast({ title: 'Perfil atualizado', description: `${updated.name} agora tem o perfil selecionado.` })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao atualizar perfil',
        description: 'Não foi possível salvar. Tente novamente.',
      })
      throw new Error('update-user-role-failed')
    }
  }, [])

  return { users, status, reload, updateRole }
}
