import { jsPDF } from 'jspdf'
import { desgloseCaja } from '@/domain/liquidacion'
import type { Liquidacion, LiquidacionSocio, Natillera } from '@/domain/types'
import { pesos } from './recibo'

/** Listado en PDF de la liquidación, con los socios y las columnas que se elijan. */

export type Quien = 'todos' | 'socios' | 'favor' | 'deben' | 'elegir'
export type Orden = 'tabla' | 'nombre' | 'mayor'

export const COLUMNAS = [
  { id: 'aportes', titulo: 'Aportes', valor: (s: LiquidacionSocio) => s.aporteALiquidar },
  { id: 'multas', titulo: 'Multas', valor: (s: LiquidacionSocio) => s.rendimientoMultas },
  { id: 'rifas', titulo: 'Rifas', valor: (s: LiquidacionSocio) => s.rendimientoRifas },
  { id: 'intereses', titulo: 'Intereses', valor: (s: LiquidacionSocio) => s.rendimientoIntereses },
  { id: 'deudas', titulo: 'Deudas', valor: (s: LiquidacionSocio) => -s.deudaPrestamos },
  { id: 'descuentos', titulo: 'Descuentos', valor: (s: LiquidacionSocio) => -s.ajustesDescuento },
  {
    id: 'gmf',
    titulo: '4x1000+cuota',
    valor: (s: LiquidacionSocio) => -(s.gmf + s.cuotaManejo),
  },
] as const
export type ColumnaId = (typeof COLUMNAS)[number]['id'] | 'total'

export interface OpcionesListado {
  quien: Quien
  /** Ids de los elegidos (solo con `quien: 'elegir'`). */
  elegidos: ReadonlySet<string>
  columnas: ReadonlySet<ColumnaId>
  orden: Orden
}

export function filtrarSocios(
  socios: readonly LiquidacionSocio[],
  { quien, elegidos, orden }: Pick<OpcionesListado, 'quien' | 'elegidos' | 'orden'>,
): LiquidacionSocio[] {
  const lista = socios.filter((s) => {
    if (quien === 'socios') return !s.externo
    if (quien === 'favor') return s.totalAPagar > 0
    if (quien === 'deben') return s.totalAPagar < 0
    if (quien === 'elegir') return elegidos.has(s.miembroId)
    return true
  })
  if (orden === 'nombre') lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  if (orden === 'mayor') lista.sort((a, b) => b.totalAPagar - a.totalAPagar)
  return lista
}

const TINTA = [28, 25, 23] as const
const GRIS = [87, 83, 78] as const
const ROJO = [153, 27, 27] as const
const VERDE = [20, 83, 45] as const

export function crearListadoPDF(
  natillera: Natillera,
  liq: Liquidacion,
  op: OpcionesListado,
): jsPDF {
  const filas = filtrarSocios(liq.socios, op)
  const cols = COLUMNAS.filter((c) => op.columnas.has(c.id))
  const conTotal = op.columnas.has('total')
  const horizontal = cols.length + (conTotal ? 1 : 0) > 3
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: horizontal ? 'l' : 'p' })
  const ANCHO = horizontal ? 279.4 : 215.9
  const ALTO = horizontal ? 215.9 : 279.4
  const M = 15
  const R = ANCHO - M
  const fs = cols.length > 4 ? 8 : 10
  const anchoTotal = conTotal ? 38 : 0
  const anchoNombre = horizontal ? 56 : 80
  const anchoCol = Math.min(31, (R - M - 10 - anchoNombre - anchoTotal) / Math.max(cols.length, 1))
  const xTotal = R
  const xCol = (i: number) => xTotal - anchoTotal - (cols.length - i - 1) * anchoCol

  const txt = (t: string, x: number, y: number, align: 'left' | 'right' = 'left') =>
    doc.text(t, x, y, { align })
  const ajustar = (t: string, ancho: number) => {
    if (doc.getTextWidth(t) <= ancho) return t
    let r = t
    while (r.length > 1 && doc.getTextWidth(r + '...') > ancho) r = r.slice(0, -1)
    return r.trimEnd() + '...'
  }
  const color = (c: readonly [number, number, number]) => doc.setTextColor(c[0], c[1], c[2])
  let y = 0

  const encabezado = () => {
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(cols.length > 4 ? 7 : 10)
      .setDrawColor(0)
      .setLineWidth(0.3)
    color(TINTA)
    txt('#', M, y)
    txt('Socio', M + 10, y)
    cols.forEach((c, i) => txt(c.titulo, xCol(i), y, 'right'))
    if (conTotal) txt('Total a pagar', xTotal, y, 'right')
    doc.line(M, y + 2, R, y + 2)
    y += 7.5
  }

  doc.setFont('helvetica', 'bold').setFontSize(16)
  color(TINTA)
  y = 20
  txt(natillera.nombre, M, y)
  y += 6.5
  doc.setFont('helvetica', 'normal').setFontSize(10)
  color(GRIS)
  const fecha = liq.fecha.split('-').reverse().join('/')
  txt(
    `Total a pagar a cada socio - ${fecha} - ${filas.length} de ${liq.socios.length} personas`,
    M,
    y,
  )
  y += 9
  encabezado()

  filas.forEach((s) => {
    if (y > ALTO - 30) {
      doc.addPage()
      y = 20
      encabezado()
    }
    doc.setFont('helvetica', 'normal').setFontSize(fs)
    color(TINTA)
    txt(String(s.numero), M, y)
    txt(ajustar(s.nombre + (s.externo ? ' (externo)' : ''), anchoNombre), M + 10, y)
    cols.forEach((c, i) => txt(pesos(c.valor(s)), xCol(i), y, 'right'))
    if (!conTotal) {
      // sin columna de total
    } else if (s.totalAPagar < 0) {
      color(ROJO)
      txt(`Debe ${pesos(-s.totalAPagar)}`, xTotal, y, 'right')
    } else txt(pesos(s.totalAPagar), xTotal, y, 'right')
    doc
      .setDrawColor(222)
      .setLineWidth(0.1)
      .line(M, y + 1.8, R, y + 1.8)
    y += 6.2
  })

  // Totales de lo que se está viendo.
  if (y > ALTO - 36) {
    doc.addPage()
    y = 20
  }
  const d = desgloseCaja(filas)
  y += 3
  doc.setDrawColor(0).setLineWidth(0.4).line(M, y, R, y)
  y += 6.5
  doc.setFont('helvetica', 'bold').setFontSize(fs)
  color(TINTA)
  txt('Totales', M + 10, y)
  cols.forEach((c, i) => txt(pesos(filas.reduce((a, s) => a + c.valor(s), 0)), xCol(i), y, 'right'))
  if (conTotal) txt(pesos(d.neto), xTotal, y, 'right')
  y += 9
  doc.setFontSize(11.5)
  color(VERDE)
  txt('Total a pagar a los socios con saldo a favor', M, y)
  txt(pesos(d.caja), xTotal, y, 'right')
  if (d.porCobrar > 0) {
    y += 6.5
    doc.setFont('helvetica', 'normal').setFontSize(10.5)
    color(ROJO)
    txt('Por cobrar a quienes deben (saldos en rojo)', M, y)
    txt(pesos(d.porCobrar), xTotal, y, 'right')
  }
  return doc
}

export function descargarListado(
  natillera: Natillera,
  liq: Liquidacion,
  op: OpcionesListado,
): void {
  crearListadoPDF(natillera, liq, op).save(
    `Total_a_pagar_${natillera.nombre.replace(/\s+/g, '_')}.pdf`,
  )
}
