import type { Aporte, ConfigNatillera, DetalleAporteMes, Id, Miembro } from './types'

export interface ResumenAportesMiembro {
  mesesPagados: number
  totalAportado: number
  rifasPagadas: number
  diasMora: number
  multasGeneradas: number
  /** Multas generadas que no se pagaron en efectivo (se descuentan al liquidar). */
  multasPendientes: number
  detalle: DetalleAporteMes[]
}

export function resumirAportes(
  miembroId: Id,
  aportes: readonly Aporte[],
  config: Pick<ConfigNatillera, 'multaPorDia' | 'periodos'>,
): ResumenAportesMiembro {
  const propios = aportes
    .filter((a) => a.miembroId === miembroId && a.periodo >= 1 && a.periodo <= config.periodos)
    .sort((a, b) => a.periodo - b.periodo)

  let multasGeneradas = 0
  let multasPendientes = 0
  let diasMora = 0
  for (const a of propios) {
    const multa = a.diasMora * config.multaPorDia
    multasGeneradas += multa
    diasMora += a.diasMora
    if (!a.multaPagada) multasPendientes += multa
  }
  return {
    mesesPagados: propios.filter((a) => a.monto > 0).length,
    totalAportado: propios.reduce((s, a) => s + a.monto, 0),
    rifasPagadas: propios.filter((a) => a.rifaPagada).length,
    diasMora,
    multasGeneradas,
    multasPendientes,
    detalle: propios.map((a) => ({
      periodo: a.periodo,
      monto: a.monto,
      rifaPagada: a.rifaPagada,
      diasMora: a.diasMora,
    })),
  }
}

/** Aporte vacío (no pagado) para un periodo. */
export const aporteVacio = (miembroId: Id, periodo: number): Aporte => ({
  miembroId,
  periodo,
  monto: 0,
  rifaPagada: false,
  diasMora: 0,
  multaPagada: false,
})

export function buscarAporte(
  aportes: readonly Aporte[],
  miembroId: Id,
  periodo: number,
): Aporte | undefined {
  return aportes.find((a) => a.miembroId === miembroId && a.periodo === periodo)
}

export const cuotaEsperada = (
  m: Pick<Miembro, 'cuota'>,
  config: Pick<ConfigNatillera, 'periodos'>,
) => m.cuota * config.periodos
