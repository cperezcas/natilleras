/**
 * Lógica del servidor para natilleras compartidas. No depende de Vercel: el almacenamiento
 * se inyecta (`Almacen`), así se prueba con uno en memoria y en producción usa Vercel Blob.
 *
 * Seguridad: cada natilleras compartida tiene un id público y DOS claves secretas (ver / editar).
 * Solo se guarda el hash SHA-256 de las claves. Quien tenga el enlace con la clave accede;
 * sin clave no se puede leer ni escribir nada.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { natilleraSchema } from '../src/data/schema.js'

export interface DocCompartido {
  v: 1
  hashVer: string
  hashEditar: string
  natillera: unknown
  actualizadoEn: string
}

export class ConflictoError extends Error {}

export interface Almacen {
  leer(id: string): Promise<{ doc: DocCompartido; etag: string } | null>
  /** `crear`: falla si ya existe. `ifMatch`: lanza `ConflictoError` si el etag ya no coincide. */
  escribir(
    id: string,
    doc: DocCompartido,
    opciones: { crear?: boolean; ifMatch?: string },
  ): Promise<{ etag: string }>
  borrar(id: string): Promise<void>
}

export type Rol = 'ver' | 'editar'

const MAX_BYTES = 2_000_000
const ID_VALIDO = /^[A-Za-z0-9_-]{22}$/

const json = (status: number, cuerpo: unknown): Response =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
const error = (status: number, mensaje: string) => json(status, { error: mensaje })

const hash = (clave: string) => createHash('sha256').update(clave).digest('hex')
const nuevaClave = () => randomBytes(16).toString('base64url')

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function rolPara(doc: DocCompartido, clave: string): Rol | null {
  if (!clave) return null
  const h = hash(clave)
  // Se evalúan ambas comparaciones para no filtrar cuál falló por tiempo.
  const editar = iguales(h, doc.hashEditar)
  const ver = iguales(h, doc.hashVer)
  return editar ? 'editar' : ver ? 'ver' : null
}

function claveDe(req: Request): string {
  const m = /^Bearer (\S+)$/.exec(req.headers.get('authorization') ?? '')
  return m?.[1] ?? ''
}

async function leerCuerpo(
  req: Request,
): Promise<{ ok: true; datos: unknown } | { ok: false; res: Response }> {
  const texto = await req.text()
  if (texto.length > MAX_BYTES)
    return { ok: false, res: error(413, 'La natillera es demasiado grande.') }
  try {
    return { ok: true, datos: JSON.parse(texto) }
  } catch {
    return { ok: false, res: error(400, 'Cuerpo JSON inválido.') }
  }
}

function validarNatillera(
  datos: unknown,
): { ok: true; natillera: unknown } | { ok: false; res: Response } {
  const r = natilleraSchema.safeParse(datos)
  if (!r.success) {
    const p = r.error.issues[0]
    return {
      ok: false,
      res: error(422, `Datos inválidos (${p?.path.join('.') ?? ''}): ${p?.message ?? ''}`),
    }
  }
  // Se valida con el esquema pero se guarda lo recibido: así no se pierden campos nuevos que
  // una versión más reciente de la app ya conozca y este esquema aún no.
  return { ok: true, natillera: datos }
}

export async function manejar(req: Request, almacen: Almacen): Promise<Response> {
  const url = new URL(req.url)
  const id = url.searchParams.get('id') ?? ''

  if (req.method === 'POST') {
    const cuerpo = await leerCuerpo(req)
    if (!cuerpo.ok) return cuerpo.res
    const v = validarNatillera((cuerpo.datos as { natillera?: unknown } | null)?.natillera)
    if (!v.ok) return v.res
    const nuevoId = randomBytes(16).toString('base64url')
    const claveVer = nuevaClave()
    const claveEditar = nuevaClave()
    const { etag } = await almacen.escribir(
      nuevoId,
      {
        v: 1,
        hashVer: hash(claveVer),
        hashEditar: hash(claveEditar),
        natillera: v.natillera,
        actualizadoEn: new Date().toISOString(),
      },
      { crear: true },
    )
    return json(201, { id: nuevoId, claveVer, claveEditar, etag })
  }

  if (!ID_VALIDO.test(id)) return error(400, 'Enlace inválido.')
  const actual = await almacen.leer(id)
  // Misma respuesta si no existe o si la clave no corresponde: no revela qué enlaces existen.
  const rol = actual ? rolPara(actual.doc, claveDe(req)) : null
  if (!actual || !rol) return error(404, 'Esta natillera no existe o el enlace ya no es válido.')

  if (req.method === 'GET') {
    if (req.headers.get('if-none-match') === actual.etag) {
      return new Response(null, { status: 304, headers: { 'cache-control': 'no-store' } })
    }
    return json(200, { natillera: actual.doc.natillera, rol, etag: actual.etag })
  }

  if (req.method === 'PUT') {
    if (rol !== 'editar') return error(403, 'Este enlace es de solo lectura.')
    const cuerpo = await leerCuerpo(req)
    if (!cuerpo.ok) return cuerpo.res
    const { natillera, etag } = (cuerpo.datos ?? {}) as { natillera?: unknown; etag?: unknown }
    if (typeof etag !== 'string') return error(400, 'Falta la versión base (etag).')
    const v = validarNatillera(natillera)
    if (!v.ok) return v.res
    if ((v.natillera as { id: string }).id !== (actual.doc.natillera as { id: string }).id) {
      return error(422, 'No se puede reemplazar por otra natillera.')
    }
    try {
      const r = await almacen.escribir(
        id,
        { ...actual.doc, natillera: v.natillera, actualizadoEn: new Date().toISOString() },
        { ifMatch: etag },
      )
      return json(200, { etag: r.etag })
    } catch (e) {
      if (!(e instanceof ConflictoError)) throw e
      const ahora = await almacen.leer(id)
      if (!ahora) return error(404, 'Esta natillera ya no se comparte.')
      return json(409, { natillera: ahora.doc.natillera, rol, etag: ahora.etag })
    }
  }

  if (req.method === 'DELETE') {
    if (rol !== 'editar') return error(403, 'Solo quien puede editar puede dejar de compartir.')
    await almacen.borrar(id)
    return json(200, { ok: true })
  }

  return error(405, 'Método no permitido.')
}
