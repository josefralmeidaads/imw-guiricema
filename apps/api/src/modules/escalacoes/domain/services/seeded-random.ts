/**
 * PRNG determinístico (mulberry32) — nunca `Math.random()` cru no algoritmo
 * de rodízio (ver .claude/skills/escala-rodizio-mensal/SKILL.md). Mesmo seed
 * sempre produz a mesma sequência, essencial pra reproduzir/testar a
 * geração de escala.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed | 0
  return function random(): number {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Hash simples e determinístico de uma lista de partes (ano, mês, função,
 * índice da rodada) para virar seed do PRNG acima — mesmo input sempre gera
 * o mesmo hash, em qualquer ambiente (não depende de Math.random nem de
 * relógio).
 */
export function hashSeed(...parts: (string | number)[]): number {
  const joined = parts.join('|')
  let hash = 0
  for (let i = 0; i < joined.length; i += 1) {
    hash = (Math.imul(31, hash) + joined.charCodeAt(i)) | 0
  }
  return hash
}
