import type { Natillera } from './types'

/**
 * Natillera de ejemplo con los datos reales del Excel "NATILLERA ESTRADA - CORREGIDA".
 * Sirve como demo en la app y como prueba de regresión: la liquidación del motor debe
 * coincidir peso a peso con la columna "Total a Pagar" de ese libro (`PAGO_ESPERADO`).
 */

interface FilaSocio {
  nombre: string
  cuota: number
  meses: number
  rifas: number
}

const SOCIOS: FilaSocio[] = [
  { nombre: 'ISABEL CRISTINA ESTRADA', cuota: 150000, meses: 12, rifas: 12 },
  { nombre: 'MARIA CATALINA ESTRADA', cuota: 150000, meses: 12, rifas: 12 },
  { nombre: 'CARLOS ARTURO ESTRADA', cuota: 300000, meses: 12, rifas: 12 },
  { nombre: 'ANA MARIA ESTRADA', cuota: 200000, meses: 12, rifas: 9 },
  { nombre: 'RICARDO GIRALDO', cuota: 100000, meses: 12, rifas: 12 },
  { nombre: 'VERONICA BOTERO', cuota: 100000, meses: 12, rifas: 12 },
  { nombre: 'MARIA ALEJANDRA ROJAS', cuota: 150000, meses: 12, rifas: 12 },
  { nombre: 'CARLOS ALBERTO ROJAS', cuota: 166000, meses: 12, rifas: 12 },
  { nombre: 'HECTOR MARIO', cuota: 200000, meses: 12, rifas: 12 },
  { nombre: 'PAULO ANDRES GOMEZ', cuota: 400000, meses: 12, rifas: 12 },
  { nombre: 'GERMAN TALABARTERIA', cuota: 100000, meses: 12, rifas: 12 },
  { nombre: 'MARTHA CHAVARRIA', cuota: 210000, meses: 12, rifas: 12 },
  { nombre: 'VIVIANA ORLANDO', cuota: 100000, meses: 10, rifas: 10 },
  { nombre: 'DAMARIS ACOLCHADOS', cuota: 100000, meses: 12, rifas: 12 },
  { nombre: 'CLAUDIA', cuota: 300000, meses: 12, rifas: 12 },
  { nombre: 'FERNANDO', cuota: 200000, meses: 12, rifas: 12 },
  { nombre: 'RICARDO GIL', cuota: 1000000, meses: 12, rifas: 4 },
  { nombre: 'JUANES', cuota: 400000, meses: 11, rifas: 11 },
  { nombre: 'EMMANUEL PORRAS', cuota: 50000, meses: 12, rifas: 12 },
  { nombre: 'TOMAS', cuota: 100000, meses: 12, rifas: 12 },
  { nombre: 'DAVID ACOLCHADOS', cuota: 265000, meses: 12, rifas: 12 },
  { nombre: 'CATALINA ESTRADA', cuota: 80000, meses: 12, rifas: 12 },
  { nombre: 'LUZ ADRIANA ESTRADA', cuota: 160000, meses: 12, rifas: 12 },
]

/** Total a pagar por socio según el Excel original (mismo orden que `SOCIOS`). */
export const PAGO_ESPERADO: number[] = [
  2182412, 2182412, 4259863, 2845016, 1489928, 1489928, 2182412, 2404007, 2874896, 5644830, 1239928,
  3013393, -260820, 1489928, 3759863, 1824896, -3475047, 4863214, 797445, 1489928, 3775125, 1212935,
  2320909,
]
export const TOTAL_PAGO_ESPERADO = 49607401

interface FilaPrestamo {
  socio: string
  fecha: string
  monto: number
  hasta: string
  capital: number
  intereses: number
}

const PRESTAMOS: FilaPrestamo[] = [
  {
    socio: 'RICARDO GIL',
    fecha: '2025-01-24',
    monto: 10000000,
    hasta: '2025-11-24',
    capital: 0,
    intereses: 5000000,
  },
  {
    socio: 'RICARDO GIL',
    fecha: '2025-03-10',
    monto: 7000000,
    hasta: '2025-11-10',
    capital: 0,
    intereses: 2450000,
  },
  {
    socio: 'CLAUDIA',
    fecha: '2025-02-13',
    monto: 1500000,
    hasta: '2025-03-11',
    capital: 1500000,
    intereses: 70000,
  },
  {
    socio: 'CLAUDIA',
    fecha: '2025-03-11',
    monto: 1000000,
    hasta: '2025-07-11',
    capital: 1000000,
    intereses: 200000,
  },
  {
    socio: 'CLAUDIA',
    fecha: '2025-07-11',
    monto: 500000,
    hasta: '2025-11-11',
    capital: 0,
    intereses: 100000,
  },
  {
    socio: 'FERNANDO',
    fecha: '2025-02-24',
    monto: 1000000,
    hasta: '2025-11-24',
    capital: 0,
    intereses: 400000,
  },
  {
    socio: 'GERMAN TALABARTERIA',
    fecha: '2025-07-15',
    monto: 250000,
    hasta: '2025-11-15',
    capital: 0,
    intereses: 50000,
  },
  {
    socio: 'CARLOS ARTURO ESTRADA',
    fecha: '2025-07-16',
    monto: 4000000,
    hasta: '2025-08-16',
    capital: 4000000,
    intereses: 200000,
  },
  {
    socio: 'VIVIANA ORLANDO',
    fecha: '2025-05-22',
    monto: 2500000,
    hasta: '2025-06-22',
    capital: 2500000,
    intereses: 125000,
  },
  {
    socio: 'VIVIANA ORLANDO',
    fecha: '2025-06-22',
    monto: 2000000,
    hasta: '2025-07-22',
    capital: 2000000,
    intereses: 100000,
  },
  {
    socio: 'VIVIANA ORLANDO',
    fecha: '2025-07-22',
    monto: 1500000,
    hasta: '2025-11-22',
    capital: 0,
    intereses: 300000,
  },
]

export function crearNatilleraEjemplo(): Natillera {
  const miembros = SOCIOS.map((s, i) => ({
    id: `demo-m${i + 1}`,
    nombre: s.nombre,
    documento: '',
    telefono: '',
    email: '',
    cuota: s.cuota,
    participaMultas: true,
    participaRifas: true,
    participaIntereses: true,
  }))
  const aportes = SOCIOS.flatMap((s, i) =>
    Array.from({ length: 12 }, (_, k) => ({
      miembroId: `demo-m${i + 1}`,
      periodo: k + 1,
      monto: k < s.meses ? s.cuota : 0,
      fecha: undefined,
      rifaPagada: k < s.rifas,
      diasMora: 0,
      multaPagada: false,
    })),
  )
  const idDe = (nombre: string) => {
    const idx = SOCIOS.findIndex((s) => s.nombre === nombre)
    if (idx < 0) throw new Error(`Socio de ejemplo no encontrado: ${nombre}`)
    return `demo-m${idx + 1}`
  }
  const prestamos = PRESTAMOS.map((p, i) => ({
    id: `demo-p${i + 1}`,
    miembroId: idDe(p.socio),
    fecha: p.fecha,
    monto: p.monto,
    tasaMensual: 0.05,
    interesHasta: p.hasta,
    pagos:
      p.capital > 0 || p.intereses > 0
        ? [{ id: `demo-p${i + 1}-1`, fecha: p.hasta, capital: p.capital, intereses: p.intereses }]
        : [],
  }))
  return {
    id: 'demo-estrada-2025',
    nombre: 'Natillera Estrada 2025',
    anio: 2025,
    estado: 'abierta',
    creadaEn: '2025-01-01T00:00:00.000Z',
    config: {
      cuotaBase: 100000,
      periodos: 12,
      mesInicio: 1,
      valorRifa: 10000,
      multaPorDia: 500,
      tasaInteresMensual: 0.05,
      gmf: 0.004,
      cuotaManejo: 2000,
      fechaCorte: '2025-11-30',
      administrador: 'Administrador',
      ciudad: 'Medellín',
    },
    miembros,
    aportes,
    prestamos,
    rifas: [],
    premios: [
      {
        id: 'demo-premio-1',
        fecha: '2025-12-01',
        descripcion: 'Premios de rifas entregados',
        valor: 150000,
      },
    ],
    // Juanes tiene un descuento de 310.000 en el Excel que no consta en la hoja de préstamos.
    ajustes: [
      {
        id: 'demo-aj-1',
        miembroId: idDe('JUANES'),
        concepto: 'Deducción de crédito (según Excel original)',
        tipo: 'descuento',
        valor: 310000,
      },
    ],
  }
}
