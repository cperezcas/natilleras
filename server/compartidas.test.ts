// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from '../src/domain/fixtures'
import { ConflictoError, manejar, type Almacen, type DocCompartido } from './compartidas'

/** Almacén en memoria con etags que cambian en cada escritura, como Vercel Blob. */
function almacenMemoria(): Almacen {
  const datos = new Map<string, { doc: DocCompartido; etag: string }>()
  let n = 0
  return {
    async leer(id) {
      return datos.get(id) ?? null
    },
    async escribir(id, doc, { crear, ifMatch }) {
      const actual = datos.get(id)
      if (crear && actual) throw new ConflictoError()
      if (ifMatch && actual?.etag !== ifMatch) throw new ConflictoError()
      const etag = `"e${++n}"`
      datos.set(id, { doc, etag })
      return { etag }
    },
    async borrar(id) {
      datos.delete(id)
    },
  }
}

const natillera = () => ({ ...crearNatilleraEjemplo(), id: 'n1', creadaEn: '2026-01-01' })
const pedir = (
  a: Almacen,
  metodo: string,
  id: string,
  clave?: string,
  cuerpo?: unknown,
  extra: Record<string, string> = {},
) =>
  manejar(
    new Request(`https://x.test/api/compartida${id ? `?id=${id}` : ''}`, {
      method: metodo,
      headers: { ...(clave ? { authorization: `Bearer ${clave}` } : {}), ...extra },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    }),
    a,
  )

describe('API de natilleras compartidas', () => {
  let a: Almacen
  let id: string
  let claveVer: string
  let claveEditar: string
  let etag: string

  beforeEach(async () => {
    a = almacenMemoria()
    const r = await pedir(a, 'POST', '', undefined, { natillera: natillera() })
    expect(r.status).toBe(201)
    const c = (await r.json()) as {
      id: string
      claveVer: string
      claveEditar: string
      etag: string
    }
    id = c.id
    claveVer = c.claveVer
    claveEditar = c.claveEditar
    etag = c.etag
  })

  it('rechaza una natillera inválida al crear', async () => {
    const r = await pedir(a, 'POST', '', undefined, { natillera: { id: 'x' } })
    expect(r.status).toBe(422)
  })

  it('con la clave de ver se lee, con rol "ver"', async () => {
    const r = await pedir(a, 'GET', id, claveVer)
    expect(r.status).toBe(200)
    const cuerpo = (await r.json()) as { rol: string; etag: string; natillera: { id: string } }
    expect(cuerpo.rol).toBe('ver')
    expect(cuerpo.natillera.id).toBe('n1')
    expect(cuerpo.etag).toBe(etag)
  })

  it('devuelve 304 si el etag no cambió', async () => {
    const r = await pedir(a, 'GET', id, claveEditar, undefined, { 'if-none-match': etag })
    expect(r.status).toBe(304)
  })

  it('sin clave, con clave errónea o con id inexistente responde igual (404)', async () => {
    expect((await pedir(a, 'GET', id)).status).toBe(404)
    expect((await pedir(a, 'GET', id, 'incorrecta')).status).toBe(404)
    expect((await pedir(a, 'GET', 'A'.repeat(22), claveVer)).status).toBe(404)
    expect((await pedir(a, 'GET', '../../etc')).status).toBe(400)
  })

  it('la clave de ver no puede escribir ni borrar', async () => {
    expect((await pedir(a, 'PUT', id, claveVer, { natillera: natillera(), etag })).status).toBe(403)
    expect((await pedir(a, 'DELETE', id, claveVer)).status).toBe(403)
  })

  it('la clave de editar guarda y devuelve un etag nuevo', async () => {
    const cambio = { ...natillera(), nombre: 'Natillera 2026 Mario Estrada' }
    const r = await pedir(a, 'PUT', id, claveEditar, { natillera: cambio, etag })
    expect(r.status).toBe(200)
    const nuevo = ((await r.json()) as { etag: string }).etag
    expect(nuevo).not.toBe(etag)
    const leido = (await (await pedir(a, 'GET', id, claveVer)).json()) as {
      natillera: { nombre: string }
    }
    expect(leido.natillera.nombre).toBe('Natillera 2026 Mario Estrada')
  })

  it('una escritura con etag viejo da 409 y entrega la versión vigente', async () => {
    await pedir(a, 'PUT', id, claveEditar, { natillera: { ...natillera(), nombre: 'A' }, etag })
    const r = await pedir(a, 'PUT', id, claveEditar, {
      natillera: { ...natillera(), nombre: 'B' },
      etag,
    })
    expect(r.status).toBe(409)
    const cuerpo = (await r.json()) as { natillera: { nombre: string }; etag: string }
    expect(cuerpo.natillera.nombre).toBe('A')
    expect(cuerpo.etag).not.toBe(etag)
  })

  it('conserva campos que este servidor no conoce (versiones nuevas de la app)', async () => {
    const conExtra = {
      ...natillera(),
      premios: [
        { id: 'p', fecha: '2026-06-01', descripcion: 'R', valor: 1, ganadorId: 'x', campoNuevo: 7 },
      ],
    }
    const r = await pedir(a, 'PUT', id, claveEditar, { natillera: conExtra, etag })
    expect(r.status).toBe(200)
    const leido = (await (await pedir(a, 'GET', id, claveVer)).json()) as {
      natillera: { premios: Array<Record<string, unknown>> }
    }
    expect(leido.natillera.premios[0]).toMatchObject({ ganadorId: 'x', campoNuevo: 7 })
  })

  it('no permite reemplazar por otra natillera (otro id)', async () => {
    const r = await pedir(a, 'PUT', id, claveEditar, {
      natillera: { ...natillera(), id: 'otra' },
      etag,
    })
    expect(r.status).toBe(422)
  })

  it('quien edita puede dejar de compartir y luego el enlace deja de funcionar', async () => {
    expect((await pedir(a, 'DELETE', id, claveEditar)).status).toBe(200)
    expect((await pedir(a, 'GET', id, claveVer)).status).toBe(404)
  })
})
