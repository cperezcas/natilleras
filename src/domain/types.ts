/**
 * Modelo de dominio de una natillera.
 * - Todos los valores monetarios son pesos colombianos enteros (COP, sin decimales).
 * - Todas las fechas son cadenas ISO `YYYY-MM-DD` (sin zona horaria).
 */

export type Id = string
export type IsoDate = string

export interface ConfigNatillera {
  /** Cuota mensual sugerida al crear un miembro. */
  cuotaBase: number
  /** Número de periodos (meses) del ciclo. También es el número de rifas esperadas por socio. */
  periodos: number
  /** Mes (1-12) del primer periodo del ciclo. */
  mesInicio: number
  /** Valor de cada rifa mensual. */
  valorRifa: number
  /** Multa por cada día de mora en el aporte. */
  multaPorDia: number
  /** Tasa de interés mensual de los préstamos (0.05 = 5 %). */
  tasaInteresMensual: number
  /** Gravamen a los movimientos financieros (0.004 = 4 x mil), descontado al pagar. */
  gmf: number
  /** Valor fijo de cuota de manejo / costo de transferencia por pago. */
  cuotaManejo: number
  /** Fecha de corte: hasta esta fecha se causan intereses de préstamos abiertos. */
  fechaCorte: IsoDate
  administrador: string
  ciudad: string
}

export interface Miembro {
  id: Id
  nombre: string
  documento: string
  telefono: string
  email: string
  /** Cuota mensual pactada. */
  cuota: number
  participaMultas: boolean
  participaRifas: boolean
  participaIntereses: boolean
  /**
   * Persona externa: no es socio ni aporta (p. ej. a quien se le hizo un préstamo). No participa en
   * repartos, no paga cuota de manejo ni gravamen, y los intereses de su préstamo se reparten entre los socios.
   */
  externo?: boolean
}

/** Registro de un aporte mensual de un miembro. */
export interface Aporte {
  miembroId: Id
  /** Número de periodo, de 1 a `config.periodos`. */
  periodo: number
  /** Monto aportado en el periodo (0 = no pagó). */
  monto: number
  fecha?: IsoDate
  rifaPagada: boolean
  /** Días de mora en este periodo (genera multa). */
  diasMora: number
  /** Si la multa se pagó en efectivo; si no, se descuenta en la liquidación. */
  multaPagada: boolean
}

export interface PagoPrestamo {
  id: Id
  fecha: IsoDate
  capital: number
  intereses: number
}

export interface Prestamo {
  id: Id
  miembroId: Id
  fecha: IsoDate
  monto: number
  /** Tasa mensual de este préstamo (por defecto la de la natillera). */
  tasaMensual: number
  /** Si se define, los intereses de un préstamo abierto se causan hasta esta fecha en vez de la fecha de corte. */
  interesHasta?: IsoDate
  nota?: string
  pagos: PagoPrestamo[]
}

/**
 * Premio de la rifa mensual: se resta del fondo de rifas a repartir. Si tiene `ganadorId`,
 * ese valor también se le entrega al ganador al liquidar (suma a su total a pagar), salvo que
 * ya se le haya entregado en efectivo (`entregado`).
 */
export interface Premio {
  id: Id
  fecha: IsoDate
  descripcion: string
  valor: number
  /** Socio que ganó el premio. Sin ganador, el premio solo se resta del fondo. */
  ganadorId?: Id
  /** Ya se entregó en efectivo durante el ciclo: no se vuelve a pagar en la liquidación. */
  entregado?: boolean
}

/**
 * Rifa de la natillera asociada a un mes. A cada socio que participa se le asignan
 * `boletasPorMiembro` boletas de `valorBoleta`. Al cerrarla se registran las boletas
 * vendidas: recaudado − premio = rendimiento, que se reparte entre los socios.
 */
export interface Rifa {
  id: Id
  nombre: string
  /** Periodo (mes) del ciclo en que se realiza, de 1 a `config.periodos`. */
  periodo: number
  premio: string
  valorPremio: number
  boletasPorMiembro: number
  valorBoleta: number
  /** Boletas vendidas; `undefined` mientras la rifa no se haya cerrado. */
  boletasVendidas?: number
}

/** Ajuste manual a la liquidación de un miembro. */
export interface Ajuste {
  id: Id
  miembroId: Id
  concepto: string
  tipo: 'descuento' | 'bonificacion'
  valor: number
}

export type EstadoNatillera = 'abierta' | 'liquidada'

export interface Natillera {
  id: Id
  nombre: string
  anio: number
  estado: EstadoNatillera
  config: ConfigNatillera
  miembros: Miembro[]
  aportes: Aporte[]
  prestamos: Prestamo[]
  premios: Premio[]
  /** Rifas por mes. Puede faltar en datos guardados antes de existir la función. */
  rifas: Rifa[]
  ajustes: Ajuste[]
  /** Foto inmutable de la liquidación, presente solo cuando `estado === 'liquidada'`. */
  liquidacion?: Liquidacion
  creadaEn: string
}

/* ----------------------------- Resultados de cálculo ----------------------------- */

export interface ResumenPrestamo {
  prestamoId: Id
  monto: number
  /** Fecha hasta la que se causaron intereses. */
  hasta: IsoDate
  mesesCausados: number
  interesesCausados: number
  capitalPagado: number
  interesesPagados: number
  saldoCapital: number
  interesesPendientes: number
  /** saldoCapital + interesesPendientes. */
  deuda: number
  /** Capital pagado por completo. */
  cerrado: boolean
  /** Capital pagado pero aún se deben intereses (que ya no crecen). Ausente en liquidaciones antiguas. */
  soloInteresesPendientes?: boolean
}

export interface DetalleAporteMes {
  periodo: number
  monto: number
  rifaPagada: boolean
  diasMora: number
}

export interface LiquidacionSocio {
  numero: number
  miembroId: Id
  nombre: string
  documento: string
  telefono: string
  email: string
  cuota: number
  mesesPagados: number
  totalAportado: number
  rifasPagadas: number
  /** Ingreso a la natillera por las rifas pagadas por el socio. */
  ingresoRifasPagadas: number
  deduccionRifas: number
  multasGeneradas: number
  deduccionMultas: number
  /** Aportes menos deducciones de rifas y multas (nunca negativo). */
  aporteALiquidar: number
  participaMultas: boolean
  participaRifas: boolean
  participaIntereses: boolean
  /** Persona externa (sin aportes): solo figura por su préstamo. */
  externo?: boolean
  rendimientoMultas: number
  /** Total por rifas: fondo de boletas mensuales + rifas por mes. */
  rendimientoRifas: number
  /** Parte de `rendimientoRifas` que viene de las rifas por mes. Ausente en liquidaciones antiguas. */
  rendimientoRifasEventos?: number
  rendimientoIntereses: number
  /** Aporte a liquidar + rendimientos. */
  subtotal: number
  deudaPrestamos: number
  ajustesDescuento: number
  ajustesBonificacion: number
  /** Premios de rifa ganados por el socio y aún por entregar (suman al total a pagar). Ausente en liquidaciones antiguas. */
  premiosGanados?: number
  /** Detalle de los premios que componen `premiosGanados`. */
  premiosDetalle?: Array<{ descripcion: string; valor: number }>
  gmf: number
  cuotaManejo: number
  totalDeducciones: number
  /** Puede ser negativo: el socio queda debiendo a la natillera. */
  totalAPagar: number
  aportesDetalle: DetalleAporteMes[]
  prestamos: ResumenPrestamo[]
  ajustes: Ajuste[]
}

export interface LiquidacionTotales {
  totalAportado: number
  ingresoRifas: number
  premiosRifas: number
  fondoRifas: number
  participantesRifas: number
  /** Rendimiento neto (recaudado − premios) de las rifas por mes cerradas. */
  rendimientoRifasEventos?: number
  multasGeneradas: number
  participantesMultas: number
  interesesCausados: number
  aportesBaseIntereses: number
  /** Intereses causados / aportes de quienes participan. */
  factorIntereses: number
  deudaPrestamos: number
  subtotal: number
  totalDeducciones: number
  totalAPagar: number
  /** Diferencia entre lo repartido y lo distribuible, por redondeo a pesos. */
  diferenciaRedondeo: number
}

export interface Liquidacion {
  fecha: IsoDate
  fechaCorte: IsoDate
  totales: LiquidacionTotales
  socios: LiquidacionSocio[]
  /** Advertencias de consistencia detectadas al liquidar. */
  advertencias: string[]
  /** Rifas por mes cerradas, para detallarlas en los recibos. Ausente en liquidaciones antiguas. */
  rifas?: DetalleRifaLiquidada[]
}

export interface DetalleRifaLiquidada {
  rifaId: Id
  nombre: string
  periodo: number
  premio: string
  valorPremio: number
  boletasVendidas: number
  valorBoleta: number
  recaudado: number
  rendimiento: number
  /** Lo que le corresponde a cada socio participante. */
  porSocio: number
}
