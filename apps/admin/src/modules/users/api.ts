import type { UpdateUserRoleDto } from '@imw/shared'
import { apiClient } from '../../lib/api-client'
import type { AdminUserDto } from './types'

/** Wrappers finos sobre `apiClient` — ambas as rotas exigem `super_admin` (ver apps/api/CLAUDE.md). */

export async function fetchAdminUsers(): Promise<AdminUserDto[]> {
  const { data } = await apiClient.get<AdminUserDto[]>('/admin/users')
  return data
}

export async function updateUserRoleRequest(id: string, payload: UpdateUserRoleDto): Promise<AdminUserDto> {
  const { data } = await apiClient.patch<AdminUserDto>(`/admin/users/${id}/role`, payload)
  return data
}
