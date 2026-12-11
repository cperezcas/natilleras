import { jsPDF } from 'jspdf'
import { etiquetaPeriodo, formatFechaCorta, formatFechaLarga } from '@/domain/dates'
import { formatNumero, formatPorcentaje } from '@/domain/money'
import { valorEnLetrasCOP } from '@/domain/numberToWords'
import { crearZip } from './zip'
import type { LiquidacionSocio, Liquidacion, Natillera } from '@/domain/types'

/**
 * Recibo de caja de la liquidación de un socio (tamaño carta, vectorial).
 * Solo usa glifos Latin-1 para ser fiel con la fuente estándar de PDF.
 */

const MARGEN = 15
const ANCHO = 215.9
const ALTO = 279.4
const CONTENIDO = ANCHO - MARGEN * 2

type RGB = [number, number, number]
const VERDE: RGB = [20, 83, 45]
const VERDE_CLARO: RGB = [240, 253, 244]
const ORO: RGB = [245, 158, 11]
const ORO_CLARO: RGB = [254, 243, 199]
const TINTA: RGB = [28, 25, 23]
const GRIS: RGB = [87, 83, 78]
const LINEA: RGB = [214, 207, 194]
const ROJO: RGB = [153, 27, 27]

export const pesos = (n: number): string => {
  const abs = formatNumero(Math.abs(n)).replace(/\s/g, '.')
  return `${n < 0 ? '-' : ''}$ ${abs}`
}

export const numeroRecibo = (
  natillera: Pick<Natillera, 'anio'>,
  socio: Pick<LiquidacionSocio, 'numero'>,
) => `${natillera.anio}-${String(socio.numero).padStart(3, '0')}`

export const nombreArchivoRecibo = (
  natillera: Pick<Natillera, 'nombre' | 'anio'>,
  socio: LiquidacionSocio,
) => {
  const limpiar = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
  return `Recibo_${limpiar(natillera.nombre)}_${String(socio.numero).padStart(3, '0')}_${limpiar(socio.nombre)}.pdf`
}

/** Qué socios incluir al descargar varios recibos. */
export type FiltroSocio = (s: LiquidacionSocio) => boolean
const TODOS: FiltroSocio = () => true
/** Quienes aportaron algo en el ciclo (excluye personas externas que solo tienen un préstamo). */
export const aportaron: FiltroSocio = (s) => !s.externo && s.totalAportado > 0

function dibujarRecibo(
  doc: jsPDF,
  natillera: Natillera,
  liq: Liquidacion,
  socio: LiquidacionSocio,
) {
  const { config } = natillera
  let y = 0

  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const stroke = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const color = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const font = (style: 'normal' | 'bold', size: number) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
  }
  const asegurar = (alto: number) => {
    if (y + alto > ALTO - 28) {
      doc.addPage()
      y = MARGEN
    }
  }

  // --- Encabezado ------------------------------------------------------------------
  fill(VERDE)
  doc.rect(0, 0, ANCHO, 34, 'F')
  fill(ORO)
  doc.rect(0, 34, ANCHO, 1.6, 'F')
  color([255, 255, 255])
  font('bold', 18)
  doc.text(natillera.nombre.toUpperCase(), MARGEN, 15, { maxWidth: 125 })
  font('normal', 10)
  doc.text(`Liquidación final · Ciclo ${natillera.anio}`, MARGEN, 24)

  fill(ORO_CLARO)
  doc.roundedRect(ANCHO - MARGEN - 56, 8, 56, 20, 2, 2, 'F')
  color(TINTA)
  font('bold', 9)
  doc.text('RECIBO DE CAJA', ANCHO - MARGEN - 28, 14.5, { align: 'center' })
  font('bold', 15)
  doc.text(`No. ${numeroRecibo(natillera, socio)}`, ANCHO - MARGEN - 28, 23, { align: 'center' })

  y = 46

  // --- Datos del pago --------------------------------------------------------------
  const saldoNegativo = socio.totalAPagar < 0
  font('normal', 9)
  color(GRIS)
  doc.text('FECHA', MARGEN, y)
  doc.text('CIUDAD', MARGEN + 62, y)
  doc.text(saldoNegativo ? 'SALDO A CARGO DEL SOCIO' : 'VALOR PAGADO', MARGEN + 108, y)
  font('bold', 11)
  color(TINTA)
  doc.text(formatFechaLarga(liq.fecha), MARGEN, y + 5.5)
  doc.text(config.ciudad || '-', MARGEN + 62, y + 5.5)
  font('bold', 15)
  color(saldoNegativo ? ROJO : VERDE)
  doc.text(pesos(Math.abs(socio.totalAPagar)), MARGEN + 108, y + 6)
  y += 14

  stroke(LINEA)
  doc.setLineWidth(0.3)
  doc.line(MARGEN, y, ANCHO - MARGEN, y)
  y += 7

  font('normal', 9)
  color(GRIS)
  doc.text(saldoNegativo ? 'SOCIO' : 'PAGADO A', MARGEN, y)
  doc.text('DOCUMENTO', MARGEN + 125, y)
  font('bold', 13)
  color(TINTA)
  doc.text(socio.nombre, MARGEN, y + 6, { maxWidth: 120 })
  font('normal', 11)
  doc.text(socio.documento || 'N/D', MARGEN + 125, y + 6)
  y += 15

  font('normal', 9)
  color(GRIS)
  doc.text(saldoNegativo ? 'LA SUMA DE (A CARGO DEL SOCIO)' : 'LA SUMA DE', MARGEN, y)
  font('bold', 10.5)
  color(TINTA)
  const letras = doc.splitTextToSize(valorEnLetrasCOP(socio.totalAPagar), CONTENIDO) as string[]
  doc.text(letras, MARGEN, y + 5.5)
  y += 5.5 + letras.length * 5 + 3

  font('normal', 9)
  color(GRIS)
  doc.text('POR CONCEPTO DE', MARGEN, y)
  font('normal', 10.5)
  color(TINTA)
  const concepto = saldoNegativo
    ? `Estado de cuenta de la liquidación de ${natillera.nombre}: el saldo de préstamos y deducciones supera lo ahorrado.`
    : `Devolución de aportes y pago de rendimientos de ${natillera.nombre}, ciclo ${natillera.anio}.`
  const lineasConcepto = doc.splitTextToSize(concepto, CONTENIDO) as string[]
  doc.text(lineasConcepto, MARGEN, y + 5.5)
  y += 5.5 + lineasConcepto.length * 5 + 5

  // --- Detalle de aportes (calendario) -----------------------------------------------
  asegurar(48)
  font('bold', 10)
  color(VERDE)
  doc.text('DETALLE DE APORTES', MARGEN, y)
  font('normal', 8.5)
  color(GRIS)
  doc.text(
    `Cuota pactada ${pesos(socio.cuota)} · R = rifa pagada · M = mora (días)`,
    ANCHO - MARGEN,
    y,
    { align: 'right' },
  )
  y += 3
  const porFila = 6
  const celdaW = CONTENIDO / porFila
  const celdaH = 13.5
  const periodos = Math.max(config.periodos, 1)
  for (let p = 1; p <= periodos; p++) {
    const col = (p - 1) % porFila
    const fila = Math.floor((p - 1) / porFila)
    const x = MARGEN + col * celdaW
    const cy = y + fila * celdaH
    const det = socio.aportesDetalle.find((d) => d.periodo === p)
    const pagado = (det?.monto ?? 0) > 0
    fill(pagado ? VERDE_CLARO : [250, 248, 244])
    stroke(LINEA)
    doc.rect(x, cy, celdaW, celdaH, 'FD')
    font('bold', 8)
    color(GRIS)
    doc.text(etiquetaPeriodo(p, config.mesInicio, natillera.anio).toUpperCase(), x + 2, cy + 4.5)
    font('bold', 9.5)
    color(pagado ? VERDE : GRIS)
    doc.text(pagado ? pesos(det!.monto) : 'Sin pago', x + 2, cy + 9.6)
    font('normal', 7.5)
    color(GRIS)
    const marcas = [det?.rifaPagada ? 'R' : '', det && det.diasMora > 0 ? `M${det.diasMora}` : '']
      .filter(Boolean)
      .join('  ')
    if (marcas) doc.text(marcas, x + celdaW - 2, cy + 4.5, { align: 'right' })
  }
  y += Math.ceil(periodos / porFila) * celdaH + 8

  // --- Cuadro de liquidación -------------------------------------------------------
  type Fila = {
    concepto: string
    detalle?: string
    valor: number
    tipo?: 'normal' | 'subtotal' | 'resta'
  }
  const filas: Fila[] = [
    {
      concepto: 'Aportes',
      detalle: `${pesos(socio.cuota)} × ${socio.mesesPagados} meses pagados`,
      valor: socio.totalAportado,
    },
  ]
  if (socio.deduccionRifas > 0)
    filas.push({
      concepto: 'Rifas no pagadas',
      detalle: `${config.periodos - socio.rifasPagadas} rifas × ${pesos(config.valorRifa)}`,
      valor: -socio.deduccionRifas,
      tipo: 'resta',
    })
  if (socio.deduccionMultas > 0)
    filas.push({
      concepto: 'Multas por mora no pagadas',
      valor: -socio.deduccionMultas,
      tipo: 'resta',
    })
  filas.push({ concepto: 'Aportes a liquidar', valor: socio.aporteALiquidar, tipo: 'subtotal' })
  filas.push({
    concepto: 'Rendimiento por multas',
    detalle: socio.participaMultas
      ? `${pesos(liq.totales.multasGeneradas)} entre ${liq.totales.participantesMultas} socios`
      : 'No participa',
    valor: socio.rendimientoMultas,
  })
  filas.push({
    concepto: 'Rendimiento por rifas',
    detalle: !socio.participaRifas
      ? 'No participa'
      : (socio.rendimientoRifasEventos ?? 0) !== 0
        ? `Incluye ${pesos(socio.rendimientoRifasEventos ?? 0)} de rifas por mes`
        : `${pesos(liq.totales.fondoRifas)} entre ${liq.totales.participantesRifas} socios`,
    valor: socio.rendimientoRifas,
  })
  filas.push({
    concepto: 'Rendimiento por intereses',
    detalle: socio.participaIntereses
      ? `${pesos(socio.totalAportado)} × ${formatPorcentaje(liq.totales.factorIntereses, 4)}`
      : 'No participa',
    valor: socio.rendimientoIntereses,
  })
  filas.push({ concepto: 'Subtotal a favor del socio', valor: socio.subtotal, tipo: 'subtotal' })
  if (socio.ajustesBonificacion > 0)
    filas.push({ concepto: 'Bonificaciones', valor: socio.ajustesBonificacion })
  for (const p of socio.premiosDetalle ?? [])
    filas.push({ concepto: 'Premio de rifa ganado', detalle: p.descripcion, valor: p.valor })
  if (socio.deudaPrestamos !== 0)
    filas.push({
      concepto: 'Deuda de préstamos',
      detalle: 'Capital e intereses pendientes',
      valor: -socio.deudaPrestamos,
      tipo: 'resta',
    })
  for (const a of socio.ajustes.filter((x) => x.tipo === 'descuento'))
    filas.push({ concepto: a.concepto, valor: -a.valor, tipo: 'resta' })
  if (socio.gmf > 0)
    filas.push({
      concepto: `Gravamen ${formatPorcentaje(natillera.config.gmf, 1)} (4 x mil)`,
      valor: -socio.gmf,
      tipo: 'resta',
    })
  if (socio.cuotaManejo > 0)
    filas.push({ concepto: 'Cuota de manejo', valor: -socio.cuotaManejo, tipo: 'resta' })

  asegurar(14 + filas.length * 7)
  font('bold', 10)
  color(VERDE)
  doc.text('LIQUIDACIÓN', MARGEN, y)
  y += 3
  fill(VERDE)
  doc.rect(MARGEN, y, CONTENIDO, 7, 'F')
  font('bold', 8.5)
  color([255, 255, 255])
  doc.text('CONCEPTO', MARGEN + 3, y + 4.8)
  doc.text('DETALLE', MARGEN + 70, y + 4.8)
  doc.text('VALOR', ANCHO - MARGEN - 3, y + 4.8, { align: 'right' })
  y += 7

  filas.forEach((f, i) => {
    asegurar(7)
    const alto = 7
    if (f.tipo === 'subtotal') {
      fill(VERDE_CLARO)
      doc.rect(MARGEN, y, CONTENIDO, alto, 'F')
    } else if (i % 2 === 1) {
      fill([250, 248, 244])
      doc.rect(MARGEN, y, CONTENIDO, alto, 'F')
    }
    font(f.tipo === 'subtotal' ? 'bold' : 'normal', 9.5)
    color(TINTA)
    doc.text(f.concepto, MARGEN + 3, y + 4.8, { maxWidth: 64 })
    font('normal', 8.5)
    color(GRIS)
    if (f.detalle) doc.text(f.detalle, MARGEN + 70, y + 4.8, { maxWidth: 80 })
    font(f.tipo === 'subtotal' ? 'bold' : 'normal', 9.5)
    color(f.valor < 0 ? ROJO : TINTA)
    doc.text(pesos(f.valor), ANCHO - MARGEN - 3, y + 4.8, { align: 'right' })
    y += alto
  })

  asegurar(16)
  fill(saldoNegativo ? [254, 226, 226] : ORO)
  doc.rect(MARGEN, y, CONTENIDO, 11, 'F')
  font('bold', 11)
  color(TINTA)
  doc.text(saldoNegativo ? 'SALDO A CARGO DEL SOCIO' : 'TOTAL A PAGAR', MARGEN + 3, y + 7.3)
  font('bold', 13)
  doc.text(pesos(socio.totalAPagar), ANCHO - MARGEN - 3, y + 7.4, { align: 'right' })
  y += 15

  // --- Préstamos ------------------------------------------------------------------
  if (socio.prestamos.length > 0) {
    asegurar(24 + socio.prestamos.length * 6.5)
    font('bold', 10)
    color(VERDE)
    doc.text('PRÉSTAMOS DEL SOCIO', MARGEN, y)
    y += 3
    fill([243, 239, 231])
    doc.rect(MARGEN, y, CONTENIDO, 6.5, 'F')
    font('bold', 8)
    color(GRIS)
    const cols = [
      MARGEN + 3,
      MARGEN + 36,
      MARGEN + 84,
      MARGEN + 114,
      MARGEN + 145,
      ANCHO - MARGEN - 3,
    ]
    doc.text('DESEMBOLSO', cols[0]!, y + 4.5)
    doc.text('CAPITAL', cols[1]!, y + 4.5)
    doc.text('INT. CAUSADOS', cols[2]!, y + 4.5)
    doc.text('PAGADO', cols[3]!, y + 4.5)
    doc.text('ESTADO', cols[4]!, y + 4.5)
    doc.text('DEUDA', cols[5]!, y + 4.5, { align: 'right' })
    y += 6.5
    socio.prestamos.forEach((p) => {
      const original = natillera.prestamos.find((x) => x.id === p.prestamoId)
      font('normal', 9)
      color(TINTA)
      doc.text(original ? formatFechaCorta(original.fecha) : '-', cols[0]!, y + 4.6)
      doc.text(pesos(p.monto), cols[1]!, y + 4.6)
      doc.text(pesos(p.interesesCausados), cols[2]!, y + 4.6)
      doc.text(pesos(p.capitalPagado + p.interesesPagados), cols[3]!, y + 4.6)
      doc.text(
        p.deuda <= 0 ? 'Pagado' : p.cerrado ? 'Debe intereses' : 'Pendiente',
        cols[4]!,
        y + 4.6,
      )
      color(p.deuda > 0 ? ROJO : TINTA)
      doc.text(pesos(p.deuda), cols[5]!, y + 4.6, { align: 'right' })
      stroke(LINEA)
      doc.line(MARGEN, y + 6.5, ANCHO - MARGEN, y + 6.5)
      y += 6.5
    })
    y += 8
  }

  // --- Rifas por mes -----------------------------------------------------------------
  const rifas = liq.rifas ?? []
  if (rifas.length > 0 && socio.participaRifas) {
    asegurar(24 + rifas.length * 6.5)
    font('bold', 10)
    color(VERDE)
    doc.text('RIFAS DEL CICLO', MARGEN, y)
    y += 3
    fill([243, 239, 231])
    doc.rect(MARGEN, y, CONTENIDO, 6.5, 'F')
    font('bold', 8)
    color(GRIS)
    const c = [MARGEN + 3, MARGEN + 62, MARGEN + 100, MARGEN + 130, ANCHO - MARGEN - 3]
    doc.text('RIFA', c[0]!, y + 4.5)
    doc.text('BOLETAS VENDIDAS', c[1]!, y + 4.5)
    doc.text('RECAUDADO', c[2]!, y + 4.5)
    doc.text('PREMIO', c[3]!, y + 4.5)
    doc.text('TU PARTE', c[4]!, y + 4.5, { align: 'right' })
    y += 6.5
    rifas.forEach((rf) => {
      font('normal', 9)
      color(TINTA)
      doc.text(
        `${rf.nombre} (${etiquetaPeriodo(rf.periodo, config.mesInicio, natillera.anio)})`,
        c[0]!,
        y + 4.6,
        { maxWidth: 56 },
      )
      doc.text(`${rf.boletasVendidas} × ${pesos(rf.valorBoleta)}`, c[1]!, y + 4.6)
      doc.text(pesos(rf.recaudado), c[2]!, y + 4.6)
      doc.text(pesos(rf.valorPremio), c[3]!, y + 4.6)
      color(rf.porSocio < 0 ? ROJO : TINTA)
      doc.text(pesos(rf.porSocio), c[4]!, y + 4.6, { align: 'right' })
      stroke(LINEA)
      doc.line(MARGEN, y + 6.5, ANCHO - MARGEN, y + 6.5)
      y += 6.5
    })
    font('normal', 8)
    color(GRIS)
    doc.text(
      'Tu parte = (recaudado - premio) dividido entre los socios participantes.',
      MARGEN,
      y + 5,
    )
    y += 10
  }

  // --- Firmas ----------------------------------------------------------------------
  // La firma se ancla al pie de la página si cabe; si no, pasa a una nueva página.
  if (y + 4 + 25 > ALTO - 16) {
    doc.addPage()
    y = MARGEN
  }
  y = Math.max(y + 4, ALTO - 50)
  stroke(TINTA)
  doc.setLineWidth(0.3)
  const firmaW = 70
  doc.line(MARGEN, y + 14, MARGEN + firmaW, y + 14)
  doc.line(ANCHO - MARGEN - firmaW, y + 14, ANCHO - MARGEN, y + 14)
  font('bold', 9.5)
  color(TINTA)
  doc.text(config.administrador || 'Administrador', MARGEN, y + 19)
  doc.text(socio.nombre, ANCHO - MARGEN - firmaW, y + 19, { maxWidth: firmaW })
  font('normal', 8.5)
  color(GRIS)
  doc.text('Administrador de la natillera', MARGEN, y + 23.5)
  doc.text(
    `Recibí conforme · C.C. ${socio.documento || '__________'}`,
    ANCHO - MARGEN - firmaW,
    y + 23.5,
  )
}

function pieDePagina(doc: jsPDF, natillera: Natillera, generado: string) {
  const total = doc.getNumberOfPages()
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.setDrawColor(LINEA[0], LINEA[1], LINEA[2])
    doc.setLineWidth(0.3)
    doc.line(MARGEN, ALTO - 16, ANCHO - MARGEN, ALTO - 16)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(GRIS[0], GRIS[1], GRIS[2])
    doc.text(
      `${natillera.nombre} · Documento generado el ${formatFechaCorta(generado)} · Valores en pesos colombianos (COP)`,
      MARGEN,
      ALTO - 11,
    )
    doc.text(`Página ${i} de ${total}`, ANCHO - MARGEN, ALTO - 11, { align: 'right' })
  }
}

function nuevoDoc(natillera: Natillera, titulo: string): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', compress: true })
  doc.setProperties({
    title: titulo,
    subject: `Liquidación ${natillera.nombre}`,
    creator: 'Natillera',
  })
  return doc
}

function exigirLiquidada(natillera: Natillera): Liquidacion {
  if (!natillera.liquidacion) throw new Error('La natillera aún no ha sido liquidada.')
  return natillera.liquidacion
}

/** PDF de un solo socio. */
export function crearReciboPDF(natillera: Natillera, socio: LiquidacionSocio): jsPDF {
  const liq = exigirLiquidada(natillera)
  const doc = nuevoDoc(
    natillera,
    `Recibo de caja ${numeroRecibo(natillera, socio)} - ${socio.nombre}`,
  )
  dibujarRecibo(doc, natillera, liq, socio)
  pieDePagina(doc, natillera, liq.fecha)
  return doc
}

/** Un solo PDF con el recibo de todos los socios (cada uno inicia en página nueva). */
export function crearRecibosPDF(natillera: Natillera, filtro: FiltroSocio = TODOS): jsPDF {
  const liq = exigirLiquidada(natillera)
  const doc = nuevoDoc(natillera, `Recibos de caja - ${natillera.nombre}`)
  liq.socios.filter(filtro).forEach((socio, i) => {
    if (i > 0) doc.addPage()
    dibujarRecibo(doc, natillera, liq, socio)
  })
  pieDePagina(doc, natillera, liq.fecha)
  return doc
}

/**
 * Un ZIP con un PDF por socio, dentro de una carpeta con el nombre de la natillera:
 * al descomprimirlo quedan todos los recibos juntos en una carpeta.
 */
export function crearZipRecibos(
  natillera: Natillera,
  filtro: FiltroSocio = TODOS,
): {
  nombre: string
  zip: Uint8Array<ArrayBuffer>
} {
  const liq = exigirLiquidada(natillera)
  const carpeta = `Recibos_${natillera.nombre.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}`
  const archivos = liq.socios.filter(filtro).map((socio) => ({
    nombre: `${carpeta}/${nombreArchivoRecibo(natillera, socio)}`,
    datos: new Uint8Array(crearReciboPDF(natillera, socio).output('arraybuffer')),
  }))
  return { nombre: `${carpeta}.zip`, zip: crearZip(archivos) }
}

export function descargarRecibosZip(natillera: Natillera, filtro: FiltroSocio = TODOS): void {
  const { nombre, zip } = crearZipRecibos(natillera, filtro)
  const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const reciboComoBlob = (doc: jsPDF): Blob => doc.output('blob')

export function descargarRecibo(natillera: Natillera, socio: LiquidacionSocio): void {
  crearReciboPDF(natillera, socio).save(nombreArchivoRecibo(natillera, socio))
}

export function descargarTodosLosRecibos(natillera: Natillera, filtro: FiltroSocio = TODOS): void {
  crearRecibosPDF(natillera, filtro).save(`Recibos_${natillera.nombre.replace(/\s+/g, '_')}.pdf`)
}

/** Comparte el PDF con la hoja nativa de compartir (WhatsApp, correo…). Devuelve false si no es posible. */
export async function compartirRecibo(
  natillera: Natillera,
  socio: LiquidacionSocio,
): Promise<boolean> {
  const archivo = new File(
    [reciboComoBlob(crearReciboPDF(natillera, socio))],
    nombreArchivoRecibo(natillera, socio),
    {
      type: 'application/pdf',
    },
  )
  if (typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [archivo] }))
    return false
  try {
    await navigator.share({
      files: [archivo],
      title: `Recibo de caja ${numeroRecibo(natillera, socio)}`,
      text: `Hola ${socio.nombre.split(' ')[0]}, este es tu recibo de liquidación de ${natillera.nombre}.`,
    })
    return true
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return true
    return false
  }
}
