/**
 * Tipagem mínima da API global injetada pelo script do Google Identity
 * Services (https://accounts.google.com/gsi/client) — carregado via
 * `<script>` (ver useGoogleIdentityScript), não um pacote npm, então não há
 * `@types` oficial. Cobre só a superfície usada por GoogleAuthButton.
 */

interface GoogleCredentialResponse {
  /** JWT (ID token) assinado pelo Google — verificado no backend antes de confiar em qualquer claim. */
  credential: string
}

interface GoogleIdConfiguration {
  client_id: string
  callback: (response: GoogleCredentialResponse) => void
}

interface GoogleAccountsId {
  initialize: (config: GoogleIdConfiguration) => void
  prompt: () => void
  disableAutoSelect: () => void
}

interface Window {
  google?: {
    accounts: {
      id: GoogleAccountsId
    }
  }
}
