import type { UserRole } from '@imw/shared'

export interface RoleOption {
  value: UserRole
  label: string
}

/**
 * Fonte ÚNICA da lista de perfis atribuíveis pelo super_admin — consumida
 * tanto pelo `Select` de "Novo usuário" (`components/create-user-sheet.tsx`)
 * quanto pelo `Select` de troca de perfil na tabela (`users-page.tsx`).
 *
 * Bug real (2026-08-01): as duas telas mantinham a MESMA lista duplicada e
 * elas divergiram — a tabela já oferecia os perfis de Louvor, mas o
 * formulário de cadastro só tinha os 4 originais, então era impossível
 * cadastrar alguém de Louvor direto (a saída era criar com outro perfil e
 * reatribuir depois). Com a lista aqui, adicionar um role em
 * `userRoleSchema` (packages/shared) e esquecer de uma das telas deixou de
 * ser possível.
 *
 * `Record<UserRole, ...>` em `ROLE_ACCENT_COLORS`/`ROLE_ICONS`
 * (`users-page.tsx`) já força o compilador a cobrir um role novo no visual;
 * esta lista fecha o mesmo buraco pro lado da ESCOLHA do perfil.
 *
 * Ordem: os 3 perfis administrativos gerais primeiro, depois o cluster de
 * Mídia, depois o de Louvor — os rótulos com prefixo do time ("Louvor — …")
 * evitam confundir os dois na hora de escolher.
 *
 * `null` (cadastro pendente, criado por Google OAuth) nunca aparece aqui —
 * não é um perfil que se escolhe, é a ausência de um.
 */
export const ROLE_OPTIONS: RoleOption[] = [
  { value: 'content_admin', label: 'Admin de conteúdo' },
  { value: 'financial_manager', label: 'Tesouraria' },
  { value: 'super_admin', label: 'Super admin' },
  // Mídia (Projeção/Stories) — `content_admin` acima também é um perfil do
  // time de Mídia (gestor de conteúdo/carousel); `user_music` é o de menor
  // privilégio, só enxerga a própria escala.
  { value: 'user_music', label: 'Mídia' },
  // Louvor — `content_admin_louvor` gerencia a escala mas NUNCA entra no
  // pool de rodízio; os dois seguintes são a linha de frente (aparecem no
  // rodízio e só enxergam a própria escala).
  { value: 'content_admin_louvor', label: 'Admin de Louvor' },
  { value: 'louvor_back_vocal', label: 'Louvor — Back vocal' },
  { value: 'louvor_instrumental', label: 'Louvor — Instrumental' },
]
