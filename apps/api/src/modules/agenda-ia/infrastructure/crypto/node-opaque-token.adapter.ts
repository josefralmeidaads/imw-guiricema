import { createHash, randomBytes } from 'node:crypto'

import type {
  GeneratedOpaqueToken,
  OpaqueTokenService,
} from '../../domain/services/opaque-token.service'

const TOKEN_BYTES = 40

/** Mesma entropia/hash de JwtTokenService.generatePasswordResetToken (320
 *  bits, sha256) — sem depender do módulo auth (ver opaque-token.service.ts). */
export class NodeOpaqueTokenAdapter implements OpaqueTokenService {
  generate(): GeneratedOpaqueToken {
    const value = randomBytes(TOKEN_BYTES).toString('hex')
    return { value, hash: this.hash(value) }
  }

  hash(value: string): string {
    return createHash('sha256').update(value).digest('hex')
  }
}
