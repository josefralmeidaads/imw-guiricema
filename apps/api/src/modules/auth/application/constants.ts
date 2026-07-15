/**
 * TTL do refresh token (dias) — usado por todo use case que emite uma nova
 * sessão (login local, cadastro local, login via Google, refresh). Extraído
 * pra cá quando o terceiro/quarto use case do módulo precisou do mesmo
 * valor — antes vivia duplicado só em login.use-case.ts e
 * refresh-session.use-case.ts.
 */
export const REFRESH_TOKEN_TTL_DAYS = 7

/**
 * TTL do token de reset de senha (minutos) — ver
 * specs/esqueci-minha-senha.md, "Decisão: token de uso único em tabela
 * Postgres própria, não Redis". Mais curto que sessão, mais longo que um
 * desafio de WebAuthn — tempo realista pra abrir o e-mail.
 */
export const PASSWORD_RESET_TOKEN_TTL_MINUTES = 30
