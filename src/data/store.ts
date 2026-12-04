import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { liquidar } from '@/domain/liquidacion'
import { todayIso } from '@/domain/dates'
import { aporteVacio, buscarAporte } from '@/domain/aportes'
import { crearNatilleraEjemplo } from '@/domain/fixtures'
import { esSoloLectura } from '@/data/compartir/estado'
import type {
  Aporte,
  Ajuste,
  ConfigNatillera,
  Id,
  Miembro,
  Natillera,
  PagoPrestamo,
  Premio,
  Prestamo,
  Rifa,
} from '@/domain/types'

export const CLAVE_DATOS = 'natilleras:datos'
/** v2: se agregan las rifas por mes. */
export const VERSION_DATOS = 2

/**
 * Lleva datos guardados por versiones anteriores al formato actual SIN eliminar nada:
 * solo agrega lo que falta. Función pura, cubierta por tests.
 */
export function migrarEstado(persisted: unknown): Estado {
  const lista = (persisted as { natilleras?: Natillera[] } | null)?.natilleras
  if (!Array.isArray(lista)) return { natilleras: [] }
  return { natilleras: lista.map((n) => ({ ...n, rifas: n.rifas ?? [] })) }
}

/** Copia intacta de lo guardado antes de migrar, por si algo saliera mal. */
function respaldarAntesDeMigrar(versionAnterior: number): void {
  try {
    const original = localStorage.getItem(CLAVE_DATOS)
    if (original) localStorage.setItem(`${CLAVE_DATOS}:respaldo-v${versionAnterior}`, original)
  } catch {
    /* sin espacio o sin acceso: no bloquear la migración */
  }
}

export const newId = (): Id => crypto.randomUUID()

export const configPorDefecto = (anio: number): ConfigNatillera => ({
  cuotaBase: 100_000,
  periodos: 12,
  mesInicio: 1,
  valorRifa: 10_000,
  multaPorDia: 500,
  tasaInteresMensual: 0.05,
  gmf: 0.004,
  cuotaManejo: 2_000,
  fechaCorte: `${anio}-12-01`,
  administrador: '',
  ciudad: '',
})

export interface NuevaNatillera {
  nombre: string
  anio: number
  config?: Partial<ConfigNatillera>
}

export const miembroNuevo = (cuota: number, datos: Partial<Miembro> = {}): Miembro => ({
  id: newId(),
  nombre: '',
  documento: '',
  telefono: '',
  email: '',
  cuota,
  participaMultas: true,
  participaRifas: true,
  participaIntereses: true,
  ...datos,
})

interface Estado {
  natilleras: Natillera[]
}

interface Acciones {
  crearNatillera: (n: NuevaNatillera) => Id
  cargarEjemplo: () => Id
  eliminarNatillera: (id: Id) => void
  reemplazarTodo: (natilleras: Natillera[]) => void
  /** Inserta o reemplaza una natillera (la usa la sincronización de natilleras compartidas). */
  reemplazarNatillera: (natillera: Natillera) => void
  importar: (natilleras: Natillera[]) => number
  actualizarNatillera: (
    id: Id,
    cambios: { nombre?: string; anio?: number; config?: Partial<ConfigNatillera> },
  ) => void

  agregarMiembro: (id: Id, datos: Partial<Miembro>) => Id
  actualizarMiembro: (id: Id, miembroId: Id, cambios: Partial<Miembro>) => void
  eliminarMiembro: (id: Id, miembroId: Id) => void

  guardarAporte: (id: Id, aporte: Aporte) => void
  /** Marca el periodo como pagado con la cuota de cada socio (solo a quienes aún no pagaron). */
  marcarPeriodoPagado: (id: Id, periodo: number) => void

  agregarPrestamo: (id: Id, datos: Omit<Prestamo, 'id' | 'pagos'>) => Id
  actualizarPrestamo: (
    id: Id,
    prestamoId: Id,
    cambios: Partial<Omit<Prestamo, 'id' | 'pagos'>>,
  ) => void
  eliminarPrestamo: (id: Id, prestamoId: Id) => void
  agregarPago: (id: Id, prestamoId: Id, pago: Omit<PagoPrestamo, 'id'>) => void
  eliminarPago: (id: Id, prestamoId: Id, pagoId: Id) => void

  agregarPremio: (id: Id, premio: Omit<Premio, 'id'>) => void
  actualizarPremio: (id: Id, premioId: Id, cambios: Partial<Omit<Premio, 'id'>>) => void
  eliminarPremio: (id: Id, premioId: Id) => void
  agregarRifa: (id: Id, rifa: Omit<Rifa, 'id' | 'boletasVendidas'>) => Id
  actualizarRifa: (id: Id, rifaId: Id, cambios: Partial<Omit<Rifa, 'id'>>) => void
  /** Registra las boletas vendidas y con ello cierra la rifa; `undefined` la reabre. */
  registrarVentaRifa: (id: Id, rifaId: Id, boletasVendidas: number | undefined) => void
  eliminarRifa: (id: Id, rifaId: Id) => void
  agregarAjuste: (id: Id, ajuste: Omit<Ajuste, 'id'>) => void
  eliminarAjuste: (id: Id, ajusteId: Id) => void

  liquidarNatillera: (id: Id) => void
  reabrirNatillera: (id: Id) => void
}

export type NatilleraStore = Estado & Acciones

export const useNatilleraStore = create<NatilleraStore>()(
  persist(
    (set, get) => {
      /**
       * Aplica un cambio a una natillera abierta. Las liquidadas están congeladas y las que se
       * abrieron con un enlace de solo lectura no se pueden modificar.
       */
      const mutar = (id: Id, fn: (n: Natillera) => Natillera) => {
        if (esSoloLectura(id)) return
        set((s) => ({
          natilleras: s.natilleras.map((n) => (n.id === id && n.estado === 'abierta' ? fn(n) : n)),
        }))
      }

      return {
        natilleras: [],

        crearNatillera: ({ nombre, anio, config }) => {
          const id = newId()
          const nueva: Natillera = {
            id,
            nombre: nombre.trim(),
            anio,
            estado: 'abierta',
            config: { ...configPorDefecto(anio), ...config },
            miembros: [],
            aportes: [],
            prestamos: [],
            premios: [],
            rifas: [],
            ajustes: [],
            creadaEn: new Date().toISOString(),
          }
          set((s) => ({ natilleras: [nueva, ...s.natilleras] }))
          return id
        },

        cargarEjemplo: () => {
          const ejemplo = {
            ...crearNatilleraEjemplo(),
            id: newId(),
            creadaEn: new Date().toISOString(),
          }
          set((s) => ({ natilleras: [ejemplo, ...s.natilleras] }))
          return ejemplo.id
        },

        eliminarNatillera: (id) =>
          set((s) => ({ natilleras: s.natilleras.filter((n) => n.id !== id) })),

        reemplazarTodo: (natilleras) => set({ natilleras }),

        reemplazarNatillera: (natillera) =>
          set((s) =>
            s.natilleras.some((n) => n.id === natillera.id)
              ? { natilleras: s.natilleras.map((n) => (n.id === natillera.id ? natillera : n)) }
              : { natilleras: [natillera, ...s.natilleras] },
          ),

        importar: (nuevas) => {
          const existentes = new Set(get().natilleras.map((n) => n.id))
          const aAgregar = nuevas.map((n) => (existentes.has(n.id) ? { ...n, id: newId() } : n))
          set((s) => ({ natilleras: [...aAgregar, ...s.natilleras] }))
          return aAgregar.length
        },

        actualizarNatillera: (id, cambios) =>
          mutar(id, (n) => ({
            ...n,
            nombre: cambios.nombre?.trim() || n.nombre,
            anio: cambios.anio ?? n.anio,
            config: { ...n.config, ...cambios.config },
          })),

        agregarMiembro: (id, datos) => {
          const nuevoId = newId()
          mutar(id, (n) => ({
            ...n,
            miembros: [...n.miembros, miembroNuevo(n.config.cuotaBase, { ...datos, id: nuevoId })],
          }))
          return nuevoId
        },

        actualizarMiembro: (id, miembroId, cambios) =>
          mutar(id, (n) => ({
            ...n,
            miembros: n.miembros.map((m) => (m.id === miembroId ? { ...m, ...cambios } : m)),
          })),

        eliminarMiembro: (id, miembroId) =>
          mutar(id, (n) => ({
            ...n,
            miembros: n.miembros.filter((m) => m.id !== miembroId),
            // Un premio no desaparece si su ganador se elimina: solo queda sin ganador.
            premios: n.premios.map((p) =>
              p.ganadorId === miembroId ? { ...p, ganadorId: undefined } : p,
            ),
            aportes: n.aportes.filter((a) => a.miembroId !== miembroId),
            prestamos: n.prestamos.filter((p) => p.miembroId !== miembroId),
            ajustes: n.ajustes.filter((a) => a.miembroId !== miembroId),
          })),

        guardarAporte: (id, aporte) =>
          mutar(id, (n) => {
            const resto = n.aportes.filter(
              (a) => !(a.miembroId === aporte.miembroId && a.periodo === aporte.periodo),
            )
            return { ...n, aportes: [...resto, aporte] }
          }),

        marcarPeriodoPagado: (id, periodo) =>
          mutar(id, (n) => {
            const hoy = todayIso()
            let aportes = n.aportes
            for (const m of n.miembros) {
              if (m.externo) continue
              const actual = buscarAporte(aportes, m.id, periodo) ?? aporteVacio(m.id, periodo)
              if (actual.monto > 0) continue
              aportes = [
                ...aportes.filter((a) => !(a.miembroId === m.id && a.periodo === periodo)),
                { ...actual, monto: m.cuota, fecha: hoy, rifaPagada: true },
              ]
            }
            return { ...n, aportes }
          }),

        agregarPrestamo: (id, datos) => {
          const nuevoId = newId()
          mutar(id, (n) => ({
            ...n,
            prestamos: [...n.prestamos, { ...datos, id: nuevoId, pagos: [] }],
          }))
          return nuevoId
        },

        actualizarPrestamo: (id, prestamoId, cambios) =>
          mutar(id, (n) => ({
            ...n,
            prestamos: n.prestamos.map((p) => (p.id === prestamoId ? { ...p, ...cambios } : p)),
          })),

        eliminarPrestamo: (id, prestamoId) =>
          mutar(id, (n) => ({ ...n, prestamos: n.prestamos.filter((p) => p.id !== prestamoId) })),

        agregarPago: (id, prestamoId, pago) =>
          mutar(id, (n) => ({
            ...n,
            prestamos: n.prestamos.map((p) =>
              p.id === prestamoId ? { ...p, pagos: [...p.pagos, { ...pago, id: newId() }] } : p,
            ),
          })),

        eliminarPago: (id, prestamoId, pagoId) =>
          mutar(id, (n) => ({
            ...n,
            prestamos: n.prestamos.map((p) =>
              p.id === prestamoId ? { ...p, pagos: p.pagos.filter((x) => x.id !== pagoId) } : p,
            ),
          })),

        agregarPremio: (id, premio) =>
          mutar(id, (n) => ({ ...n, premios: [...n.premios, { ...premio, id: newId() }] })),
        actualizarPremio: (id, premioId, cambios) =>
          mutar(id, (n) => ({
            ...n,
            premios: n.premios.map((p) => (p.id === premioId ? { ...p, ...cambios } : p)),
          })),
        eliminarPremio: (id, premioId) =>
          mutar(id, (n) => ({ ...n, premios: n.premios.filter((p) => p.id !== premioId) })),
        agregarRifa: (id, rifa) => {
          const nuevoId = newId()
          mutar(id, (n) => ({ ...n, rifas: [...(n.rifas ?? []), { ...rifa, id: nuevoId }] }))
          return nuevoId
        },
        actualizarRifa: (id, rifaId, cambios) =>
          mutar(id, (n) => ({
            ...n,
            rifas: (n.rifas ?? []).map((r) => (r.id === rifaId ? { ...r, ...cambios } : r)),
          })),
        registrarVentaRifa: (id, rifaId, boletasVendidas) =>
          mutar(id, (n) => ({
            ...n,
            rifas: (n.rifas ?? []).map((r) => (r.id === rifaId ? { ...r, boletasVendidas } : r)),
          })),
        eliminarRifa: (id, rifaId) =>
          mutar(id, (n) => ({ ...n, rifas: (n.rifas ?? []).filter((r) => r.id !== rifaId) })),
        agregarAjuste: (id, ajuste) =>
          mutar(id, (n) => ({ ...n, ajustes: [...n.ajustes, { ...ajuste, id: newId() }] })),
        eliminarAjuste: (id, ajusteId) =>
          mutar(id, (n) => ({ ...n, ajustes: n.ajustes.filter((a) => a.id !== ajusteId) })),

        liquidarNatillera: (id) =>
          mutar(id, (n) => ({ ...n, estado: 'liquidada', liquidacion: liquidar(n) })),

        reabrirNatillera: (id) => {
          if (esSoloLectura(id)) return
          set((s) => ({
            natilleras: s.natilleras.map((n) =>
              n.id === id ? { ...n, estado: 'abierta', liquidacion: undefined } : n,
            ),
          }))
        },
      }
    },
    {
      name: CLAVE_DATOS,
      version: VERSION_DATOS,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ natilleras: s.natilleras }),
      migrate: (persisted, version) => {
        respaldarAntesDeMigrar(version)
        return migrarEstado(persisted)
      },
    },
  ),
)

export const useNatillera = (id: Id | undefined): Natillera | undefined =>
  useNatilleraStore((s) => s.natilleras.find((n) => n.id === id))
