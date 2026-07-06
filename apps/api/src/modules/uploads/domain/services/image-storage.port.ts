/** Resultado de um armazenamento bem-sucedido — `url` é o path público de
 *  onde o arquivo pode ser lido de volta (ver LocalImageStorageAdapter e
 *  specs/upload-imagens-posts.md). */
export interface StoredImage {
  url: string
}

/**
 * Port de armazenamento de imagem (Clean Architecture — ver apps/api/CLAUDE.md).
 * `domain`/`application` só conhecem esta interface; quem grava em disco,
 * S3 ou qualquer outro destino é decisão de `infrastructure`
 * (LocalImageStorageAdapter hoje, podendo trocar por um adapter de object
 * storage no futuro sem tocar em UploadImageUseCase).
 */
export interface ImageStoragePort {
  store(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
  ): Promise<StoredImage>
}
