import type { IsoDate } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export function parseIso(iso: IsoDate): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) throw new Error(`Fecha inválida: "${iso}"`)
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) }
}

export function toIso(y: number, m: number, d: number): IsoDate {
  return `${y}-${pad(m)}-${pad(d)}`
}

export function todayIso(now: Date = new Date()): IsoDate {
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

function isLastDayOfFebruary(y: number, m: number, d: number): boolean {
  if (m !== 2) return false
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  return d === (leap ? 29 : 28)
}

/**
 * Días entre dos fechas con el método comercial 30/360 (US/NASD), igual que
 * DAYS360 de Excel. Es la base con la que la natillera cobra sus intereses.
 */
export function days360(desde: IsoDate, hasta: IsoDate): number {
  const a = parseIso(desde)
  const b = parseIso(hasta)
  let d1 = a.d
  let d2 = b.d
  if (isLastDayOfFebruary(a.y, a.m, a.d) && isLastDayOfFebruary(b.y, b.m, b.d)) d2 = 30
  if (isLastDayOfFebruary(a.y, a.m, a.d)) d1 = 30
  if (d2 === 31 && d1 >= 30) d2 = 30
  if (d1 === 31) d1 = 30
  return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1)
}

/** Meses (fraccionarios) entre dos fechas con base 30/360. Nunca negativo. */
export function mesesEntre(desde: IsoDate, hasta: IsoDate): number {
  return Math.max(0, days360(desde, hasta) / 30)
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export const nombreMes = (m: number): string => MESES[(((m - 1) % 12) + 12) % 12] ?? ''

/** Mes (1-12) y año calendario de un periodo del ciclo. */
export function periodoACalendario(
  periodo: number,
  mesInicio: number,
  anio: number,
): { mes: number; anio: number } {
  const idx = mesInicio - 1 + (periodo - 1)
  return { mes: (idx % 12) + 1, anio: anio + Math.floor(idx / 12) }
}

export function etiquetaPeriodo(periodo: number, mesInicio: number, anio: number): string {
  const { mes, anio: a } = periodoACalendario(periodo, mesInicio, anio)
  const nombre = nombreMes(mes)
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1, 3)} ${String(a).slice(2)}`
}

export function formatFechaLarga(iso: IsoDate): string {
  const { y, m, d } = parseIso(iso)
  return `${d} de ${nombreMes(m)} de ${y}`
}

export function formatFechaCorta(iso: IsoDate): string {
  const { y, m, d } = parseIso(iso)
  return `${pad(d)}/${pad(m)}/${y}`
}
