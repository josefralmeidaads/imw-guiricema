export interface StoredFile {
  /** Path relativo servido publicamente (ex.: /uploads/escalas/<uuid>.pdf) —
   *  mesma convenção de ImageStoragePort (uploads module): só a camada de
   *  apresentação promove isso pra URL absoluta, porque só ela conhece o
   *  host da requisição. */
  url: string
}

export interface FileStoragePort {
  store(buffer: Buffer, extension: string): Promise<StoredFile>
}
