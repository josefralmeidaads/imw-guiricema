import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type {
  ImageStoragePort,
  StoredImage,
} from '../../domain/services/image-storage.port'

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

/**
 * Implementação em disco local do ImageStoragePort (ver
 * specs/upload-imagens-posts.md). Diretório base configurável via
 * UPLOADS_DIR (default ./uploads, mesmo diretório citado no
 * docker-compose.yml) — precisa de volume próprio pra persistir entre
 * restarts de container, mas isso é decisão de infra, fora do escopo desta
 * classe.
 *
 * Nome de arquivo é sempre randomUUID() + extensão. A extensão vem
 * exclusivamente do mimetype já validado por validateImageFile (allowlist
 * fechada jpeg/png/webp) — nunca do nome de arquivo enviado pelo cliente,
 * que é uma string arbitrária não confiável. Se a extensão viesse do nome
 * do cliente, um mimetype `image/jpeg` válido com filename "x.html"
 * gravaria `<uuid>.html`, servido pelo @fastify/static com
 * `Content-Type: text/html` — XSS armazenado via conteúdo disfarçado de
 * imagem. Path traversal via nome de arquivo também não é possível, já que
 * o nome do cliente nunca é usado para montar o path em disco.
 */
export class LocalImageStorageAdapter implements ImageStoragePort {
  constructor(
    private readonly baseDir: string = process.env.UPLOADS_DIR ?? './uploads',
  ) {}

  async store(
    buffer: Buffer,
    _originalName: string,
    mimeType: string,
  ): Promise<StoredImage> {
    const extension = MIME_TO_EXTENSION[mimeType] ?? ''
    const fileName = `${randomUUID()}${extension}`

    await mkdir(this.baseDir, { recursive: true })
    await writeFile(path.join(this.baseDir, fileName), buffer)

    // Path relativo, público — @fastify/static serve UPLOADS_DIR no
    // prefixo /uploads (ver shared-kernel/http/build-app.ts). Quem promove
    // isso pra URL absoluta (exigida por imageUploadResponseSchema) é a
    // camada de apresentação, que conhece o host da requisição — ver
    // UploadController.
    return { url: `/uploads/${fileName}` }
  }
}
