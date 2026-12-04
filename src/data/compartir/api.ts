import { natilleraSchema } from '@/data/schema'
import type { Natillera } from '@/domain/types'
import type { Rol } from './estado'

const URL_API = '/api/compartida'

export type Resultado<T> =
  | { ok: true; datos: T }
  | { ok: false; motivo: 'no-existe' | 'sin-permiso' | 'red' | 'error'; mensaje: string }

const q = (id: string) => `${URL_API}?id=${encodeURIComponent(id)}`
const auth = (clave: string) => ({ authorization: `Bearer ${clave}` })

/**
 * Valida lo recibido pero devuelve el objeto original: si otra persona usa una versión más nueva
 * de la app con campos que esta versión no conoce, no se descartan (si se descartaran, al guardar
 * esta versión los borraría de la nube para todos).
 */
function natilleraValida(datos: unknown): Natillera | null {
  if (!natilleraSchema.safeParse(datos).success) return null
  const n = datos as Record<string, unknown>
  return { ...n, rifas: n.rifas ?? [] } as unknown as Natillera
}

async function pedir(url: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(url, { ...init, cache: 'no-store' })
  } catch {
    return null
  }
}

async function mensajeDe(r: Response): Promise<string> {
  try {
    return ((await r.json()) as { error?: string }).error ?? 'Error inesperado.'
  } catch {
    return 'Error inesperado.'
  }
}

async function fallo(r: Response | null): Promise<Resultado<never>> {
  if (!r) return { ok: false, motivo: 'red', mensaje: 'Sin conexión con el servidor.' }
  const mensaje = await mensajeDe(r)
  if (r.status === 404) return { ok: false, motivo: 'no-existe', mensaje }
  if (r.status === 403) return { ok: false, motivo: 'sin-permiso', mensaje }
  return { ok: false, motivo: 'error', mensaje }
}

export interface Creada {
  id: string
  claveVer: string
  claveEditar: string
  etag: string
}

export async function crear(natillera: Natillera): Promise<Resultado<Creada>> {
  const r = await pedir(URL_API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ natillera }),
  })
  if (!r?.ok) return fallo(r)
  return { ok: true, datos: (await r.json()) as Creada }
}

export type Lectura =
  { cambio: false } | { cambio: true; natillera: Natillera; rol: Rol; etag: string }

/** Lee la versión vigente. Con `etag` conocido, responde `cambio: false` si no hubo novedades. */
export async function leer(id: string, clave: string, etag?: string): Promise<Resultado<Lectura>> {
  const r = await pedir(q(id), {
    headers: { ...auth(clave), ...(etag ? { 'if-none-match': etag } : {}) },
  })
  if (r?.status === 304) return { ok: true, datos: { cambio: false } }
  if (!r?.ok) return fallo(r)
  const cuerpo = (await r.json()) as { natillera: unknown; rol: Rol; etag: string }
  const natillera = natilleraValida(cuerpo.natillera)
  if (!natillera)
    return { ok: false, motivo: 'error', mensaje: 'La natillera recibida no es válida.' }
  return { ok: true, datos: { cambio: true, natillera, rol: cuerpo.rol, etag: cuerpo.etag } }
}

export type Guardado =
  { guardado: true; etag: string } | { guardado: false; remota: Natillera; etag: string }

/** Guarda sobre `etag`. Si otra persona guardó antes, devuelve la versión remota para fusionar. */
export async function guardar(
  id: string,
  clave: string,
  natillera: Natillera,
  etag: string,
): Promise<Resultado<Guardado>> {
  const r = await pedir(q(id), {
    method: 'PUT',
    headers: { ...auth(clave), 'content-type': 'application/json' },
    body: JSON.stringify({ natillera, etag }),
  })
  if (r?.status === 409) {
    const c = (await r.json()) as { natillera: unknown; etag: string }
    const remota = natilleraValida(c.natillera)
    if (!remota)
      return { ok: false, motivo: 'error', mensaje: 'La natillera recibida no es válida.' }
    return { ok: true, datos: { guardado: false, remota, etag: c.etag } }
  }
  if (!r?.ok) return fallo(r)
  return { ok: true, datos: { guardado: true, etag: ((await r.json()) as { etag: string }).etag } }
}

export async function dejarDeCompartir(id: string, clave: string): Promise<Resultado<null>> {
  const r = await pedir(q(id), { method: 'DELETE', headers: auth(clave) })
  if (!r?.ok) return fallo(r)
  return { ok: true, datos: null }
}
