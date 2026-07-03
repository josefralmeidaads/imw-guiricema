/**
 * TTL do refresh token (dias) — usado por todo use case que emite uma nova
 * sessão (login local, cadastro local, login via Google, refresh). Extraído
 * pra cá quando o terceiro/quarto use case do módulo precisou do mesmo
 * valor — antes vivia duplicado só em login.use-case.ts e
 * refresh-session.use-case.ts.
 */
export const REFRESH_TOKEN_TTL_DAYS = 7
