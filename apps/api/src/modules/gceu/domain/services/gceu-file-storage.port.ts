export interface StoredGceuFile {
  /** Path relativo servido publicamente (ex.: /uploads/gceu/<uuid>.pdf) —
   *  mesma convenção de FileStoragePort (escalacoes) e ImageStoragePort
   *  (uploads). Só a camada de apresentação promove isso pra URL absoluta. */
  url: string
}

export interface GceuFileStoragePort {
  store(buffer: Buffer, extension: string): Promise<StoredGceuFile>
}
