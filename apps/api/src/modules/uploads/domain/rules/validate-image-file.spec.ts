import { describe, expect, it } from 'vitest'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  validateImageFile,
} from './validate-image-file'

describe('validateImageFile', () => {
  it('aceita jpeg dentro do limite de tamanho', () => {
    expect(() =>
      validateImageFile({ mimeType: 'image/jpeg', sizeInBytes: 1024 }),
    ).not.toThrow()
  })

  it('aceita png e webp', () => {
    expect(() =>
      validateImageFile({ mimeType: 'image/png', sizeInBytes: 1024 }),
    ).not.toThrow()
    expect(() =>
      validateImageFile({ mimeType: 'image/webp', sizeInBytes: 1024 }),
    ).not.toThrow()
  })

  it('rejeita mimetype não permitido (ex: pdf) com BadRequestError', () => {
    expect(() =>
      validateImageFile({ mimeType: 'application/pdf', sizeInBytes: 1024 }),
    ).toThrow(BadRequestError)
  })

  it('rejeita arquivo maior que 5MB com BadRequestError', () => {
    expect(() =>
      validateImageFile({
        mimeType: 'image/jpeg',
        sizeInBytes: MAX_IMAGE_FILE_SIZE_BYTES + 1,
      }),
    ).toThrow(BadRequestError)
  })

  it('aceita arquivo exatamente no limite de 5MB (inclusivo)', () => {
    expect(() =>
      validateImageFile({
        mimeType: 'image/jpeg',
        sizeInBytes: MAX_IMAGE_FILE_SIZE_BYTES,
      }),
    ).not.toThrow()
  })
})
