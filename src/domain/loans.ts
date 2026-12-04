import { mesesEntre } from './dates'
import type { IsoDate, Prestamo, ResumenPrestamo } from './types'

/**
 * Calcula intereses, saldos y deuda de un préstamo.
 *
 * Regla: interés simple mensual sobre el saldo de capital vigente, con meses
 * contados en base 30/360 (igual que la hoja "Prestamos" del Excel original).
 * Cada abono a capital divide el préstamo en tramos; el saldo de cada tramo
 * causa `tasaMensual × meses`. Si el capital queda en cero, los intereses se
 * detienen en la fecha de ese abono; si no, corren hasta `interesHasta`
 * o, por defecto, hasta la fecha de corte de la natillera.
 *
 * Los intereses NUNCA generan intereses: se causan solo sobre el saldo de capital.
 * Si el socio paga el capital y deja intereses sin pagar, esa cifra queda fija como
 * deuda (no crece con el tiempo) y se descuenta al liquidar.
 */
export function calcularPrestamo(prestamo: Prestamo, fechaCorte: IsoDate): ResumenPrestamo {
  const pagos = [...prestamo.pagos].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const capitalPagado = pagos.reduce((s, p) => s + p.capital, 0)
  const interesesPagados = pagos.reduce((s, p) => s + p.intereses, 0)
  const saldoCapital = prestamo.monto - capitalPagado
  const cerrado = saldoCapital <= 0

  // Fecha en que el abono a capital dejó el saldo en cero. Un pago posterior solo de
  // intereses NO mueve esta fecha: los intereses no se cobran sobre intereses.
  let acumulado = 0
  let fechaCierre: IsoDate | undefined
  for (const pago of pagos) {
    if (pago.capital <= 0) continue
    acumulado += pago.capital
    if (acumulado >= prestamo.monto) {
      fechaCierre = pago.fecha
      break
    }
  }

  const hasta: IsoDate =
    cerrado && fechaCierre
      ? fechaCierre
      : prestamo.interesHasta && prestamo.interesHasta >= prestamo.fecha
        ? prestamo.interesHasta
        : fechaCorte < prestamo.fecha
          ? prestamo.fecha
          : fechaCorte

  let saldo = prestamo.monto
  let cursor = prestamo.fecha
  let intereses = 0
  let meses = 0
  for (const pago of pagos) {
    if (pago.capital <= 0) continue
    const fin = pago.fecha > hasta ? hasta : pago.fecha
    const m = mesesEntre(cursor, fin)
    intereses += saldo * prestamo.tasaMensual * m
    meses += m
    saldo -= pago.capital
    cursor = fin
    if (saldo <= 0) break
  }
  if (saldo > 0) {
    const m = mesesEntre(cursor, hasta)
    intereses += saldo * prestamo.tasaMensual * m
    meses += m
  }

  const interesesCausados = Math.round(intereses)
  const interesesPendientes = interesesCausados - interesesPagados
  const deuda = saldoCapital + interesesPendientes
  return {
    prestamoId: prestamo.id,
    monto: prestamo.monto,
    hasta,
    mesesCausados: meses,
    interesesCausados,
    capitalPagado,
    interesesPagados,
    saldoCapital,
    interesesPendientes,
    deuda,
    cerrado,
    soloInteresesPendientes: cerrado && interesesPendientes > 0,
  }
}
