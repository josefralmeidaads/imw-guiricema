import type {
  CreateUserDto,
  UpdateUserPasswordDto,
  UpdateUserProfileDto,
  UpdateUserRoleDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type { AdminUserDto } from './types'

/** Wrappers finos sobre `apiClient` — todas as rotas exigem `super_admin` (ver apps/api/CLAUDE.md). */

export async function fetchAdminUsers(): Promise<AdminUserDto[]> {
  const { data } = await apiClient.get<AdminUserDto[]>('/admin/users')
  return data
}

export async function createUserRequest(
  payload: CreateUserDto,
): Promise<AdminUserDto> {
  const { data } = await apiClient.post<AdminUserDto>('/admin/users', payload)
  return data
}

export async function updateUserRoleRequest(
  id: string,
  payload: UpdateUserRoleDto,
): Promise<AdminUserDto> {
  const { data } = await apiClient.patch<AdminUserDto>(
    `/admin/users/${id}/role`,
    payload,
  )
  return data
}

export async function updateUserProfileRequest(
  id: string,
  payload: UpdateUserProfileDto,
): Promise<AdminUserDto> {
  const { data } = await apiClient.patch<AdminUserDto>(
    `/admin/users/${id}/profile`,
    payload,
  )
  return data
}

/** Soft delete — isActive: false, nunca remove a linha (ver specs/exclusao-usuario-admin.md). */
export async function deleteUserRequest(id: string): Promise<AdminUserDto> {
  const { data } = await apiClient.delete<AdminUserDto>(`/admin/users/${id}`)
  return data
}

export async function reactivateUserRequest(id: string): Promise<AdminUserDto> {
  const { data } = await apiClient.patch<AdminUserDto>(
    `/admin/users/${id}/reactivate`,
  )
  return data
}

/** Define a senha de OUTRO usuário (ver specs/exclusao-completa-usuario.md) — nunca a própria. */
export async function updateUserPasswordRequest(
  id: string,
  payload: UpdateUserPasswordDto,
): Promise<AdminUserDto> {
  const { data } = await apiClient.patch<AdminUserDto>(
    `/admin/users/${id}/password`,
    payload,
  )
  return data
}

/** Exclusão COMPLETA/irreversível — some da listagem pra sempre (ver specs/exclusao-completa-usuario.md). */
export async function hardDeleteUserRequest(id: string): Promise<AdminUserDto> {
  const { data } = await apiClient.post<AdminUserDto>(
    `/admin/users/${id}/hard-delete`,
  )
  return data
}
