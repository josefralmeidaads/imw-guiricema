/**
 * Formato de resposta de `GET/POST/PATCH /admin/agenda-ia/approved-senders`
 * (ver agenda-approved-sender-to-http.ts no backend) — não duplica schema
 * Zod (payload de LEITURA, mesma convenção de AdminUserDto em
 * modules/users/types.ts).
 */
export interface AgendaApprovedSenderDto {
  id: string
  label: string
  // E.164 BR — ver packages/shared/schemas/user.ts, brazilianPhoneE164Schema.
  phone: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}
