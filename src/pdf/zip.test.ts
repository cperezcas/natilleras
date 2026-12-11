import { describe, expect, it } from 'vitest'
import { crc32, crearZip } from './zip'

describe('zip', () => {
  it('calcula el CRC32 estándar', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('genera un ZIP con los archivos y los nombres en UTF-8', () => {
    const datos = new TextEncoder().encode('hola')
    const zip = crearZip([{ nombre: 'Carpeta/Año.txt', datos }])
    const v = new DataView(zip.buffer)
    expect(v.getUint32(0, true)).toBe(0x04034b50)
    expect(v.getUint32(zip.length - 22, true)).toBe(0x06054b50)
    expect(v.getUint16(zip.length - 22 + 10, true)).toBe(1)
  })
})
