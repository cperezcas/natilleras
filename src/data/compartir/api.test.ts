import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearNatilleraEjemplo } from '@/domain/fixtures'
import type { Natillera } from '@/domain/types'
import { leer } from './api'
import { huella } from './fusionar'

const natillera = (): Natillera => ({
  ...crearNatilleraEjemplo(),
  id: 'n1',
  creadaEn: '2026-01-01',
})

afterEach(() => vi.unstubAllGlobals())

describe('leer (versiones distintas de la app)', () => {
  it('conserva los campos que esta versión no conoce, para no borrarlos al guardar', async () => {
    const n = natillera()
    const remota = {
      ...n,
      campoFuturo: { x: 1 },
      premios: [
        {
          id: 'p1',
          fecha: '2026-06-01',
          descripcion: 'Rifa',
          valor: 150000,
          ganadorId: n.miembros[0]!.id,
          campoNuevo: true,
        },
      ],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ natillera: remota, rol: 'editar', etag: '"e1"' })),
      ),
    )
    const r = await leer('id', 'clave')
    expect(r.ok && r.datos.cambio).toBe(true)
    if (!r.ok || !r.datos.cambio) return
    expect((r.datos.natillera as unknown as Record<string, unknown>).campoFuturo).toEqual({ x: 1 })
    expect(r.datos.natillera.premios[0]).toMatchObject({
      ganadorId: n.miembros[0]!.id,
      campoNuevo: true,
    })
  })

  it('rechaza una natillera inválida', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response(JSON.stringify({ natillera: { id: 'x' }, rol: 'ver', etag: 'e' })),
      ),
    )
    const r = await leer('id', 'clave')
    expect(r.ok).toBe(false)
  })
})

describe('huella', () => {
  it('es igual para el mismo contenido sin importar el orden de claves', () => {
    expect(huella({ a: 1, b: [1, 2] })).toBe(huella({ b: [1, 2], a: 1, c: undefined }))
  })
  it('cambia si cambia cualquier dato', () => {
    const n = natillera()
    const otra = {
      ...n,
      miembros: n.miembros.map((m, i) => (i === 0 ? { ...m, telefono: '3001112233' } : m)),
    }
    expect(huella(otra)).not.toBe(huella(n))
    expect(huella(n)).toMatch(/^[0-9A-Z]{6}$/)
  })
})
