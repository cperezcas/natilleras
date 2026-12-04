/**
 * Motor de sincronización de natillera compartidas.
 *
 * - Cambios locales → se guardan en la nube unos instantes después (con control de versión).
 * - Cambios de otros → se descargan cada pocos segundos y al volver a la pestaña.
 * - Si dos personas guardan a la vez, se fusionan los cambios (ver `fusionar.ts`) sin perder datos.
 */
import { useNatilleraStore } from '@/data/store'
import type { Id, Natillera } from '@/domain/types'
import * as api from './api'
import {
  guardarCompartida,
  marcarSync,
  quitarCompartida,
  useCompartidas,
  type Compartida,
  type Rol,
} from './estado'
import { fusionarNatillera, iguales } from './fusionar'

const ESPERA_GUARDADO_MS = 1200
const SONDEO_MS = 8000
const MAX_INTENTOS = 4

const natilleraLocal = (id: Id): Natillera | undefined =>
  useNatilleraStore.getState().natilleras.find((n) => n.id === id)
const compartida = (id: Id): Compartida | undefined => useCompartidas.getState().compartidas[id]
const actualizar = (id: Id, cambios: Partial<Compartida>) => {
  const c = compartida(id)
  if (c) guardarCompartida(id, { ...c, ...cambios })
}

/** Una natillera de editor tiene cambios locales sin subir. */
export function hayCambiosPendientes(id: Id): boolean {
  const c = compartida(id)
  const n = natilleraLocal(id)
  return !!c && !!n && c.rol === 'editar' && !c.cerrada && !iguales(n, c.base)
}

/* ------------------------------ Crear y unirse ------------------------------ */

export type ResultadoCompartir = { ok: true } | { ok: false; mensaje: string }

/** Empieza a compartir una natillera local: la sube y guarda las claves en este equipo. */
export async function compartirNatillera(id: Id): Promise<ResultadoCompartir> {
  const n = natilleraLocal(id)
  if (!n) return { ok: false, mensaje: 'No se encontró la natillera.' }
  const r = await api.crear(n)
  if (!r.ok) return { ok: false, mensaje: r.mensaje }
  guardarCompartida(id, {
    compartidaId: r.datos.id,
    clave: r.datos.claveEditar,
    claveVer: r.datos.claveVer,
    rol: 'editar',
    etag: r.datos.etag,
    base: n,
  })
  marcarSync(id, 'sincronizada')
  return { ok: true }
}

export type ResultadoUnirse =
  { ok: true; natilleraId: Id; rol: Rol } | { ok: false; mensaje: string }

/** Abre una natillera compartida desde un enlace: la descarga y la deja sincronizándose. */
export async function unirseANatillera(
  compartidaId: string,
  clave: string,
): Promise<ResultadoUnirse> {
  const r = await api.leer(compartidaId, clave)
  if (!r.ok) return { ok: false, mensaje: r.mensaje }
  if (!r.datos.cambio) return { ok: false, mensaje: 'Respuesta inesperada del servidor.' }
  const { natillera, rol, etag } = r.datos

  const existente = natilleraLocal(natillera.id)
  if (existente && !compartida(natillera.id)) {
    // Ya había una copia local sin vincular: se guarda aparte antes de reemplazarla.
    try {
      localStorage.setItem(`natilleras:antes-de-unirse:${natillera.id}`, JSON.stringify(existente))
    } catch {
      /* sin espacio: no bloquear */
    }
  }
  useNatilleraStore.getState().reemplazarNatillera(natillera)
  guardarCompartida(natillera.id, { compartidaId, clave, rol, etag, base: natillera })
  marcarSync(natillera.id, 'sincronizada')
  return { ok: true, natilleraId: natillera.id, rol }
}

/** Deja de compartir: borra la copia de la nube (solo editores) o simplemente se desvincula. */
export async function dejarDeCompartir(id: Id): Promise<ResultadoCompartir> {
  const c = compartida(id)
  if (!c) return { ok: true }
  if (c.rol === 'editar' && !c.cerrada) {
    const r = await api.dejarDeCompartir(c.compartidaId, c.clave)
    if (!r.ok && r.motivo !== 'no-existe') return { ok: false, mensaje: r.mensaje }
  }
  quitarCompartida(id)
  return { ok: true }
}

/* ------------------------------ Sincronización ------------------------------ */

const enCurso = new Set<Id>()

/** Sube los cambios locales y/o baja los remotos de una natillera. Seguro de llamar en cualquier momento. */
export async function sincronizar(id: Id): Promise<void> {
  const c = compartida(id)
  if (!c || c.cerrada || enCurso.has(id)) return
  enCurso.add(id)
  try {
    if (hayCambiosPendientes(id)) await subir(id)
    else await bajar(id)
  } finally {
    enCurso.delete(id)
  }
}

async function bajar(id: Id): Promise<void> {
  const c = compartida(id)
  if (!c) return
  const r = await api.leer(c.compartidaId, c.clave, c.etag)
  if (!r.ok) {
    if (r.motivo === 'no-existe') {
      actualizar(id, { cerrada: true })
      marcarSync(id, 'cerrada')
    } else marcarSync(id, 'sin-conexion')
    return
  }
  if (r.datos.cambio) {
    // Si el usuario editó mientras bajábamos, esos cambios se subirán en la próxima pasada
    // (la fusión de `subir` se hace contra `base`); aquí solo se reemplaza si sigue sin cambios.
    if (hayCambiosPendientes(id)) return
    useNatilleraStore.getState().reemplazarNatillera(r.datos.natillera)
    actualizar(id, { etag: r.datos.etag, base: r.datos.natillera, rol: r.datos.rol })
  }
  marcarSync(id, 'sincronizada')
}

async function subir(id: Id): Promise<void> {
  marcarSync(id, 'guardando')
  for (let intento = 0; intento < MAX_INTENTOS; intento++) {
    const c = compartida(id)
    const local = natilleraLocal(id)
    if (!c || !local) return
    const r = await api.guardar(c.compartidaId, c.clave, local, c.etag)
    if (!r.ok) {
      if (r.motivo === 'no-existe') {
        actualizar(id, { cerrada: true })
        marcarSync(id, 'cerrada')
      } else marcarSync(id, 'sin-conexion')
      return
    }
    if (r.datos.guardado) {
      // `base` es lo que se subió; si el usuario siguió editando, quedará pendiente para la siguiente pasada.
      actualizar(id, { etag: r.datos.etag, base: local })
      marcarSync(id, 'sincronizada')
      return
    }
    // Conflicto: otra persona guardó antes. Se fusiona lo local sobre lo remoto y se reintenta.
    const fusionada = fusionarNatillera(c.base, natilleraLocal(id) ?? local, r.datos.remota)
    useNatilleraStore.getState().reemplazarNatillera(fusionada)
    actualizar(id, { etag: r.datos.etag, base: r.datos.remota })
  }
  marcarSync(id, 'sin-conexion')
}

/* ------------------------------ Arranque ------------------------------ */

let iniciada = false
const temporizadores = new Map<Id, ReturnType<typeof setTimeout>>()

function programarGuardado(id: Id): void {
  clearTimeout(temporizadores.get(id))
  temporizadores.set(
    id,
    setTimeout(() => {
      temporizadores.delete(id)
      void sincronizar(id)
    }, ESPERA_GUARDADO_MS),
  )
}

const todas = (): Id[] => Object.keys(useCompartidas.getState().compartidas)
const sincronizarTodas = () => todas().forEach((id) => void sincronizar(id))

/** Sincroniza todas las natilleras compartidas y espera a que termine (p. ej. antes de recargar la app). */
export const sincronizarTodasYEsperar = (): Promise<unknown> =>
  Promise.all(todas().map((id) => sincronizar(id)))

/** Activa la sincronización automática. Idempotente; devuelve una función para detenerla. */
export function iniciarSincronizacion(): () => void {
  if (iniciada) return () => {}
  iniciada = true

  // Cada cambio local de una natillera compartida se sube poco después.
  const baja = useNatilleraStore.subscribe(() => {
    for (const id of todas()) if (hayCambiosPendientes(id)) programarGuardado(id)
  })
  const sondeo = setInterval(() => {
    if (document.visibilityState === 'visible') sincronizarTodas()
  }, SONDEO_MS)
  const alVolver = () => {
    if (document.visibilityState === 'visible') sincronizarTodas()
  }
  document.addEventListener('visibilitychange', alVolver)
  window.addEventListener('online', alVolver)
  sincronizarTodas()

  return () => {
    iniciada = false
    baja()
    clearInterval(sondeo)
    temporizadores.forEach(clearTimeout)
    temporizadores.clear()
    document.removeEventListener('visibilitychange', alVolver)
    window.removeEventListener('online', alVolver)
  }
}
