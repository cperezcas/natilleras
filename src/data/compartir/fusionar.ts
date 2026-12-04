/**
 * Fusión de tres vías de una natillera compartida.
 *
 * Cuando dos personas editan a la vez, el servidor rechaza la segunda escritura. Entonces cada
 * cliente fusiona: `base` (última versión sincronizada), `local` (lo que cambió esta persona) y
 * `remoto` (lo que hay en la nube). Reglas:
 *  - Solo lo que cambió localmente respecto de `base` se aplica sobre `remoto`; lo demás se toma de `remoto`.
 *  - Las listas se fusionan por elemento (por id, o socio+mes en aportes): dos personas que agregan
 *    o editan registros distintos conservan ambos.
 *  - Si ambos cambiaron el mismo dato, gana el cambio local (el más reciente en el tiempo).
 *  - Si uno borra un registro que el otro modificó, se conserva el modificado (no se pierden datos).
 * Función pura, cubierta por tests.
 */
import type { Natillera } from '@/domain/types'

function canonico(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonico)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, x]) => [k, canonico(x)]),
    )
  }
  return v
}

/** Igualdad profunda por valor, sin importar el orden de las claves ni las claves `undefined`. */
export const iguales = (a: unknown, b: unknown): boolean =>
  JSON.stringify(canonico(a)) === JSON.stringify(canonico(b))

/**
 * Código corto (6 caracteres) que resume el contenido de una natillera. Dos personas con la misma
 * huella ven exactamente los mismos datos: sirve para comprobar que están sincronizadas.
 */
export function huella(valor: unknown): string {
  const texto = JSON.stringify(canonico(valor))
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6)
}

type Obj = Record<string, unknown>

/** Por campo: si lo local no cambió respecto de la base, se toma el remoto; si cambió, el local. */
function fusionarCampos<T extends object>(base: T, local: T, remoto: T): T {
  const b = base as Obj
  const l = local as Obj
  const r = remoto as Obj
  const salida: Obj = {}
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const v = iguales(l[k], b[k]) ? r[k] : l[k]
    if (v !== undefined) salida[k] = v
  }
  return salida as T
}

function fusionarLista<T>(
  base: readonly T[],
  local: readonly T[],
  remoto: readonly T[],
  clave: (t: T) => string,
  fusionarItem?: (b: T, l: T, r: T) => T,
): T[] {
  const mapa = (xs: readonly T[]) => new Map(xs.map((x) => [clave(x), x]))
  const mb = mapa(base)
  const ml = mapa(local)
  const mr = mapa(remoto)
  const claves = [...new Set([...remoto.map(clave), ...local.map(clave)])]
  const salida: T[] = []
  for (const k of claves) {
    const b = mb.get(k)
    const l = ml.get(k)
    const r = mr.get(k)
    let elegido: T | undefined
    if (b === undefined) {
      // Agregado por alguno (o por ambos con la misma clave: gana el local).
      elegido = l ?? r
    } else {
      const localCambio = l === undefined || !iguales(l, b)
      const remotoCambio = r === undefined || !iguales(r, b)
      if (!localCambio) elegido = r
      else if (!remotoCambio) elegido = l
      else if (l === undefined) elegido = r
      else if (r === undefined) elegido = l
      else elegido = fusionarItem ? fusionarItem(b, l, r) : l
    }
    if (elegido !== undefined) salida.push(elegido)
  }
  return salida
}

type Prestamo = Natillera['prestamos'][number]

export function fusionarNatillera(base: Natillera, local: Natillera, remoto: Natillera): Natillera {
  const porId = <T extends { id: string }>(t: T) => t.id
  const miembros = fusionarLista(
    base.miembros,
    local.miembros,
    remoto.miembros,
    porId,
    fusionarCampos,
  )
  const idsMiembros = new Set(miembros.map((m) => m.id))
  // Si alguien borró un socio, se descartan los registros que quedaron huérfanos.
  const deSocio = <T extends { miembroId: string }>(xs: T[]) =>
    xs.filter((x) => idsMiembros.has(x.miembroId))

  const prestamos = fusionarLista<Prestamo>(
    base.prestamos,
    local.prestamos,
    remoto.prestamos,
    porId,
    (b, l, r) => ({
      ...fusionarCampos(b, l, r),
      pagos: fusionarLista(b.pagos, l.pagos, r.pagos, porId),
    }),
  )

  const resto = fusionarCampos(
    {
      ...base,
      miembros: [],
      aportes: [],
      prestamos: [],
      premios: [],
      rifas: [],
      ajustes: [],
      config: undefined,
    },
    {
      ...local,
      miembros: [],
      aportes: [],
      prestamos: [],
      premios: [],
      rifas: [],
      ajustes: [],
      config: undefined,
    },
    {
      ...remoto,
      miembros: [],
      aportes: [],
      prestamos: [],
      premios: [],
      rifas: [],
      ajustes: [],
      config: undefined,
    },
  )

  return {
    ...resto,
    config: fusionarCampos(base.config, local.config, remoto.config),
    miembros,
    aportes: deSocio(
      fusionarLista(
        base.aportes,
        local.aportes,
        remoto.aportes,
        (a) => `${a.miembroId}|${a.periodo}`,
      ),
    ),
    prestamos: deSocio(prestamos),
    premios: fusionarLista(base.premios, local.premios, remoto.premios, porId),
    rifas: fusionarLista(
      base.rifas ?? [],
      local.rifas ?? [],
      remoto.rifas ?? [],
      porId,
      fusionarCampos,
    ),
    ajustes: deSocio(
      fusionarLista(base.ajustes, local.ajustes, remoto.ajustes, porId, fusionarCampos),
    ),
  }
}
