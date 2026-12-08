import { resumirAportes } from './aportes'
import { calcularPrestamo } from './loans'
import { todayIso } from './dates'
import { formatCOP } from './money'
import { resumirRifas } from './rifas'
import type {
  Liquidacion,
  LiquidacionSocio,
  LiquidacionTotales,
  Natillera,
  ResumenPrestamo,
} from './types'

/**
 * Liquidación de una natillera. Replica, paso a paso, el Excel "NATILLERA ESTRADA":
 *
 *  1. Aportes a liquidar = aportes − deducción de rifas no pagadas − multas no pagadas.
 *  2. Multas generadas se reparten por partes iguales entre quienes participan en multas.
 *  3. Fondo de rifas = rifas pagadas − premios entregados; se reparte en partes iguales.
 *     A esto se suma el rendimiento (recaudado − premio) de cada rifa por mes cerrada,
 *     también en partes iguales entre quienes participan en rifas.
 *  4. Intereses causados de todos los préstamos se reparten en proporción al aporte
 *     (factor = intereses / aportes de quienes participan en intereses).
 *  5. Subtotal = aportes a liquidar + multas + rifas + intereses.
 *  6. A pagar = subtotal + bonificaciones + premios ganados por entregar
 *     − deuda de préstamos − descuentos − 4x1000 − cuota de manejo.
 *     (Un premio con ganador ya se restó del fondo de rifas; aquí se le entrega a quien lo ganó.)
 */
export function liquidar(natillera: Natillera, hoy: string = todayIso()): Liquidacion {
  const { config } = natillera
  const advertencias: string[] = []

  const base = natillera.miembros.map((m) => {
    const ap = resumirAportes(m.id, natillera.aportes, config)
    const prestamos: ResumenPrestamo[] = natillera.prestamos
      .filter((p) => p.miembroId === m.id)
      .map((p) => calcularPrestamo(p, config.fechaCorte))
    const rifasEsperadas = config.periodos
    const deduccionRifas = m.externo
      ? 0
      : Math.max(0, (rifasEsperadas - ap.rifasPagadas) * config.valorRifa)
    const deduccionMultas = ap.multasPendientes
    const aporteALiquidar = Math.max(0, ap.totalAportado - deduccionRifas - deduccionMultas)
    return { m, ap, prestamos, deduccionRifas, deduccionMultas, aporteALiquidar }
  })

  // --- Totales de ingresos a distribuir -------------------------------------------
  const totalAportado = base.reduce((s, b) => s + b.ap.totalAportado, 0)
  const ingresoRifas = base.reduce((s, b) => s + b.ap.rifasPagadas * config.valorRifa, 0)
  const premiosRifas = natillera.premios.reduce((s, p) => s + p.valor, 0)
  const fondoRifas = Math.max(0, ingresoRifas - premiosRifas)
  const rifasCerradas = resumirRifas(natillera).filter(({ r }) => r.cerrada)
  const rendimientoRifasEventos = rifasCerradas.reduce((s, { r }) => s + r.rendimiento, 0)
  const multasGeneradas = base.reduce((s, b) => s + b.ap.multasGeneradas, 0)
  const interesesCausados = base.reduce(
    (s, b) => s + b.prestamos.reduce((t, p) => t + p.interesesCausados, 0),
    0,
  )

  const partMultas = base.filter((b) => b.m.participaMultas).length
  const partRifas = base.filter((b) => b.m.participaRifas).length
  const aportesBaseIntereses = base
    .filter((b) => b.m.participaIntereses)
    .reduce((s, b) => s + b.ap.totalAportado, 0)
  const factorIntereses = aportesBaseIntereses > 0 ? interesesCausados / aportesBaseIntereses : 0

  if (premiosRifas > ingresoRifas) {
    advertencias.push('Los premios de rifa entregados superan lo recaudado en rifas.')
  }
  if (partMultas === 0 && multasGeneradas > 0) {
    advertencias.push('Hay multas generadas pero ningún socio participa en su reparto.')
  }
  if (partRifas === 0 && (fondoRifas > 0 || rendimientoRifasEventos !== 0)) {
    advertencias.push('Hay fondo de rifas pero ningún socio participa en su reparto.')
  }
  for (const { rifa, r } of rifasCerradas) {
    if (r.rendimiento < 0) {
      advertencias.push(
        `La rifa "${rifa.nombre}" cerró con pérdida de ${formatCOP(-r.rendimiento)}: el premio superó lo recaudado y se descuenta entre los socios.`,
      )
    }
  }
  if (aportesBaseIntereses === 0 && interesesCausados > 0) {
    advertencias.push(
      'Hay intereses causados pero ningún socio con aportes participa en su reparto.',
    )
  }

  // --- Liquidación por socio -----------------------------------------------------
  const socios: LiquidacionSocio[] = base.map((b, i) => {
    const { m, ap, prestamos } = b
    const rendimientoMultas =
      m.participaMultas && partMultas > 0 ? Math.round(multasGeneradas / partMultas) : 0
    const rendimientoRifasMensuales =
      m.participaRifas && partRifas > 0 ? Math.round(fondoRifas / partRifas) : 0
    const rendimientoRifasEv =
      m.participaRifas && partRifas > 0 ? Math.round(rendimientoRifasEventos / partRifas) : 0
    const rendimientoRifas = rendimientoRifasMensuales + rendimientoRifasEv
    const rendimientoIntereses = m.participaIntereses
      ? Math.round(ap.totalAportado * factorIntereses)
      : 0
    const subtotal = Math.round(
      b.aporteALiquidar + rendimientoMultas + rendimientoRifas + rendimientoIntereses,
    )
    const deudaPrestamos = prestamos.reduce((s, p) => s + p.deuda, 0)
    const ajustes = natillera.ajustes.filter((a) => a.miembroId === m.id)
    const ajustesDescuento = ajustes
      .filter((a) => a.tipo === 'descuento')
      .reduce((s, a) => s + a.valor, 0)
    const ajustesBonificacion = ajustes
      .filter((a) => a.tipo === 'bonificacion')
      .reduce((s, a) => s + a.valor, 0)
    const premiosDetalle = natillera.premios
      .filter((p) => p.ganadorId === m.id && !p.entregado)
      .map((p) => ({ descripcion: p.descripcion, valor: p.valor }))
    const premiosGanados = premiosDetalle.reduce((s, p) => s + p.valor, 0)
    // Una persona externa no recibe pago de socio: no se le cobra gravamen ni cuota de manejo.
    const gmf = m.externo ? 0 : Math.round(subtotal * config.gmf)
    const cuotaManejo = m.externo ? 0 : config.cuotaManejo
    const totalDeducciones = deudaPrestamos + ajustesDescuento + gmf + cuotaManejo
    const totalAPagar = subtotal + ajustesBonificacion + premiosGanados - totalDeducciones

    if (totalAPagar < 0) {
      advertencias.push(
        `${m.nombre} queda con saldo a cargo por ${formatCOP(Math.abs(totalAPagar))}.`,
      )
    }
    return {
      numero: i + 1,
      miembroId: m.id,
      nombre: m.nombre,
      documento: m.documento,
      telefono: m.telefono,
      email: m.email,
      cuota: m.cuota,
      mesesPagados: ap.mesesPagados,
      totalAportado: ap.totalAportado,
      rifasPagadas: ap.rifasPagadas,
      ingresoRifasPagadas: ap.rifasPagadas * config.valorRifa,
      deduccionRifas: b.deduccionRifas,
      multasGeneradas: ap.multasGeneradas,
      deduccionMultas: b.deduccionMultas,
      aporteALiquidar: b.aporteALiquidar,
      participaMultas: m.participaMultas,
      participaRifas: m.participaRifas,
      participaIntereses: m.participaIntereses,
      externo: m.externo ?? false,
      rendimientoMultas,
      rendimientoRifas,
      rendimientoRifasEventos: rendimientoRifasEv,
      rendimientoIntereses,
      subtotal,
      deudaPrestamos,
      ajustesDescuento,
      ajustesBonificacion,
      premiosGanados,
      premiosDetalle,
      gmf,
      cuotaManejo,
      totalDeducciones,
      totalAPagar,
      aportesDetalle: ap.detalle,
      prestamos,
      ajustes,
    }
  })

  const distribuido = socios.reduce(
    (s, x) => s + x.rendimientoMultas + x.rendimientoRifas + x.rendimientoIntereses,
    0,
  )
  const distribuible =
    (partMultas > 0 ? multasGeneradas : 0) +
    (partRifas > 0 ? fondoRifas + rendimientoRifasEventos : 0) +
    (aportesBaseIntereses > 0 ? interesesCausados : 0)

  const totales: LiquidacionTotales = {
    totalAportado,
    ingresoRifas,
    premiosRifas,
    fondoRifas,
    participantesRifas: partRifas,
    rendimientoRifasEventos,
    multasGeneradas,
    participantesMultas: partMultas,
    interesesCausados,
    aportesBaseIntereses,
    factorIntereses,
    deudaPrestamos: socios.reduce((s, x) => s + x.deudaPrestamos, 0),
    subtotal: socios.reduce((s, x) => s + x.subtotal, 0),
    totalDeducciones: socios.reduce((s, x) => s + x.totalDeducciones, 0),
    totalAPagar: socios.reduce((s, x) => s + x.totalAPagar, 0),
    diferenciaRedondeo: distribuido - distribuible,
  }

  const rifas = rifasCerradas.map(({ rifa, r }) => ({
    rifaId: rifa.id,
    nombre: rifa.nombre,
    periodo: rifa.periodo,
    premio: rifa.premio,
    valorPremio: rifa.valorPremio,
    boletasVendidas: r.boletasVendidas,
    valorBoleta: rifa.valorBoleta,
    recaudado: r.recaudado,
    rendimiento: r.rendimiento,
    porSocio: r.porSocio,
  }))

  return { fecha: hoy, fechaCorte: config.fechaCorte, totales, socios, advertencias, rifas }
}

/**
 * Cuadre de la caja: de dónde sale el dinero y cuánto hay que tener para pagar a los socios.
 * Todo se suma de las filas de los socios, así que cada línea coincide con la tabla.
 *   subtotal + bonificaciones + premios − deudas − descuentos − 4x1000 − manejo = neto
 *   neto + lo que deben quienes quedan en negativo = caja (lo que se paga a los socios con saldo a favor)
 */
export interface DesgloseCaja {
  aportes: number
  multas: number
  rifas: number
  intereses: number
  subtotal: number
  bonificaciones: number
  premios: number
  deudas: number
  descuentos: number
  gmf: number
  cuotaManejo: number
  neto: number
  porCobrar: number
  caja: number
  deudores: Array<{ nombre: string; valor: number }>
}

export function desgloseCaja(socios: readonly LiquidacionSocio[]): DesgloseCaja {
  const suma = (f: (s: LiquidacionSocio) => number) => socios.reduce((a, s) => a + f(s), 0)
  const deudores = socios
    .filter((s) => s.totalAPagar < 0)
    .map((s) => ({ nombre: s.nombre, valor: -s.totalAPagar }))
  return {
    aportes: suma((s) => s.aporteALiquidar),
    multas: suma((s) => s.rendimientoMultas),
    rifas: suma((s) => s.rendimientoRifas),
    intereses: suma((s) => s.rendimientoIntereses),
    subtotal: suma((s) => s.subtotal),
    bonificaciones: suma((s) => s.ajustesBonificacion),
    premios: suma((s) => s.premiosGanados ?? 0),
    deudas: suma((s) => s.deudaPrestamos),
    descuentos: suma((s) => s.ajustesDescuento),
    gmf: suma((s) => s.gmf),
    cuotaManejo: suma((s) => s.cuotaManejo),
    neto: suma((s) => s.totalAPagar),
    porCobrar: deudores.reduce((a, d) => a + d.valor, 0),
    caja: suma((s) => Math.max(0, s.totalAPagar)),
    deudores,
  }
}
