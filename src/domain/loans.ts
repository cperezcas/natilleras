import { mesesEntre } from './dates'
import type { IsoDate, Prestamo, ResumenPrestamo } from './types'

/**
 * Calcula intereses, saldos y deuda de un préstamo.
 *
 * Regla: interés simple mensual sobre el saldo de capital vigente, con meses
 * contados en base 30/360 (igual que la hoja "Prestamos" del Excel original).
 * Cada abono a capital divide el préstamo en tramos; el saldo de cada tramo
 * causa `tasaMensual × meses`. Si el capital queda en cero, los intereses se
 * detienen en la fecha del último abono; si no, corren hasta `interesHasta`
 * o, por defecto, hasta la fecha de corte de la natillera.
 */
export function calcularPrestamo(prestamo: Prestamo, fechaCorte: IsoDate): ResumenPrestamo {
  const pagos = [...prestamo.pagos].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const capitalPagado = pagos.reduce((s, p) => s + p.capital, 0)
  const interesesPagados = pagos.reduce((s, p) => s + p.intereses, 0)
  const saldoCapital = prestamo.monto - capitalPagado
  const cerrado = saldoCapital <= 0

  const ultimoPago = pagos.at(-1)
  const hasta: IsoDate =
    cerrado && ultimoPago
      ? ultimoPago.fecha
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
    deuda: saldoCapital + interesesPendientes,
    cerrado,
  }
}
