import { calcularPrestamo } from './loans'
import type { Natillera } from './types'

export interface ResumenPeriodo {
  periodo: number
  recaudado: number
  esperado: number
  pagaron: number
}

export interface ResumenGeneral {
  socios: number
  totalAportado: number
  totalEsperado: number
  porcentajeRecaudo: number
  rifasRecaudadas: number
  premiosEntregados: number
  multasGeneradas: number
  capitalPrestado: number
  saldoCapital: number
  interesesCausados: number
  interesesPagados: number
  interesesPendientes: number
  prestamosActivos: number
  porPeriodo: ResumenPeriodo[]
  /** Dinero líquido estimado en caja: aportes + rifas + intereses cobrados − capital prestado vigente − premios. */
  efectivoEstimado: number
}

export function resumirNatillera(n: Natillera): ResumenGeneral {
  const { config } = n
  const periodos = Array.from({ length: config.periodos }, (_, i) => i + 1)
  const porPeriodo: ResumenPeriodo[] = periodos.map((periodo) => {
    const delPeriodo = n.aportes.filter((a) => a.periodo === periodo)
    return {
      periodo,
      recaudado: delPeriodo.reduce((s, a) => s + a.monto, 0),
      esperado: n.miembros.reduce((s, m) => s + m.cuota, 0),
      pagaron: delPeriodo.filter((a) => a.monto > 0).length,
    }
  })
  const totalAportado = porPeriodo.reduce((s, p) => s + p.recaudado, 0)
  const totalEsperado = porPeriodo.reduce((s, p) => s + p.esperado, 0)
  const rifasRecaudadas =
    n.aportes.filter((a) => a.rifaPagada && a.periodo <= config.periodos).length * config.valorRifa
  const premiosEntregados = n.premios.reduce((s, p) => s + p.valor, 0)
  const multasGeneradas = n.aportes.reduce((s, a) => s + a.diasMora * config.multaPorDia, 0)
  const multasCobradas = n.aportes
    .filter((a) => a.multaPagada)
    .reduce((s, a) => s + a.diasMora * config.multaPorDia, 0)

  const res = n.prestamos.map((p) => calcularPrestamo(p, config.fechaCorte))
  const capitalPrestado = res.reduce((s, r) => s + r.monto, 0)
  const saldoCapital = res.reduce((s, r) => s + Math.max(0, r.saldoCapital), 0)
  const interesesCausados = res.reduce((s, r) => s + r.interesesCausados, 0)
  const interesesPagados = res.reduce((s, r) => s + r.interesesPagados, 0)
  const capitalRecuperado = res.reduce((s, r) => s + r.capitalPagado, 0)

  return {
    socios: n.miembros.filter((m) => !m.externo).length,
    totalAportado,
    totalEsperado,
    porcentajeRecaudo: totalEsperado > 0 ? totalAportado / totalEsperado : 0,
    rifasRecaudadas,
    premiosEntregados,
    multasGeneradas,
    capitalPrestado,
    saldoCapital,
    interesesCausados,
    interesesPagados,
    interesesPendientes: interesesCausados - interesesPagados,
    prestamosActivos: res.filter((r) => !r.cerrado).length,
    porPeriodo,
    efectivoEstimado:
      totalAportado +
      rifasRecaudadas +
      multasCobradas +
      interesesPagados +
      capitalRecuperado -
      capitalPrestado -
      premiosEntregados,
  }
}
