import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Id, Natillera } from '@/domain/types'

export type Rol = 'ver' | 'editar'

/** Datos locales (no viajan en la natillera) de una natillera que se comparte o a la que te uniste. */
export interface Compartida {
  compartidaId: string
  /** Clave secreta con la que se accede (la del enlace que se usó). */
  clave: string
  rol: Rol
  /** Solo quien creó el enlace la conoce: permite volver a mostrar el enlace de solo lectura. */
  claveVer?: string
  /** Versión del servidor que tenemos. */
  etag: string
  /** Última versión sincronizada: sirve para saber qué cambió localmente y para fusionar. */
  base: Natillera
  /** El dueño dejó de compartirla: se conserva la copia local pero ya no se sincroniza. */
  cerrada?: boolean
}

export type EstadoSync = 'sincronizada' | 'guardando' | 'sin-conexion' | 'cerrada'

interface Estado {
  compartidas: Record<Id, Compartida>
  /** Estado en vivo (no se persiste). */
  sync: Record<Id, EstadoSync>
  /** Marca de tiempo de la última sincronización correcta (no se persiste). */
  ultima: Record<Id, number>
}

export const useCompartidas = create<Estado>()(
  persist(() => ({ compartidas: {}, sync: {}, ultima: {} }) as Estado, {
    name: 'natilleras:compartidas',
    version: 1,
    storage: createJSONStorage(() => localStorage),
    partialize: (s) => ({ compartidas: s.compartidas }),
  }),
)

export const rolDe = (id: Id): Rol | undefined => useCompartidas.getState().compartidas[id]?.rol

/** Quien abrió un enlace de solo lectura no puede modificar la natillera. */
export const esSoloLectura = (id: Id): boolean => rolDe(id) === 'ver'

export function guardarCompartida(id: Id, c: Compartida): void {
  useCompartidas.setState((s) => ({ compartidas: { ...s.compartidas, [id]: c } }))
}

export function quitarCompartida(id: Id): void {
  useCompartidas.setState((s) => {
    const { [id]: _quitada, ...resto } = s.compartidas
    void _quitada
    return { compartidas: resto }
  })
}

export function marcarSync(id: Id, estado: EstadoSync): void {
  useCompartidas.setState((s) => ({
    sync: { ...s.sync, [id]: estado },
    ultima: estado === 'sincronizada' ? { ...s.ultima, [id]: Date.now() } : s.ultima,
  }))
}

export const useCompartida = (id: Id | undefined): Compartida | undefined =>
  useCompartidas((s) => (id ? s.compartidas[id] : undefined))

export const useEstadoSync = (id: Id | undefined): EstadoSync | undefined =>
  useCompartidas((s) => (id ? s.sync[id] : undefined))
