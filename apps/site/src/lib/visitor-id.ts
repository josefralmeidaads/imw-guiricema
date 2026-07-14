const STORAGE_KEY = 'imw-visitor-id'

let cachedVisitorId: string | null = null

/**
 * ID anônimo de visitante (ver specs/visitor-identity.md) — gerado e
 * persistido no client via localStorage, não cookie: site, admin e api são
 * subdomínios irmãos em produção, cookie cross-domain exigiria `Domain=`
 * compartilhado que não existe hoje. Limitação aceita por design: não é
 * identidade estável entre navegadores/dispositivos, nem sobrevive a
 * limpeza de dados do navegador.
 */
export function getVisitorId(): string {
  if (cachedVisitorId) return cachedVisitorId

  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored) {
    cachedVisitorId = stored
    return cachedVisitorId
  }

  const generated = crypto.randomUUID()
  localStorage.setItem(STORAGE_KEY, generated)
  cachedVisitorId = generated
  return cachedVisitorId
}
