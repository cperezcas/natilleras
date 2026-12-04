import { describe, expect, it } from 'vitest'
import { days360, etiquetaPeriodo, mesesEntre } from './dates'
import { crearNatilleraEjemplo, PAGO_ESPERADO, TOTAL_PAGO_ESPERADO } from './fixtures'
import { calcularPrestamo } from './loans'
import { liquidar } from './liquidacion'
import { numeroALetras, valorEnLetrasCOP } from './numberToWords'
import type { Prestamo } from './types'

describe('days360 (igual que DAYS360 de Excel)', () => {
  it.each([
    ['2025-01-24', '2025-11-24', 300],
    ['2025-02-13', '2025-03-11', 28],
    ['2025-01-31', '2025-03-31', 60],
    ['2024-02-29', '2024-03-31', 30],
    ['2025-03-10', '2025-11-10', 240],
  ])('%s → %s = %i', (a, b, esperado) => {
    expect(days360(a, b)).toBe(esperado)
  })
  it('nunca devuelve meses negativos', () => {
    expect(mesesEntre('2025-05-01', '2025-01-01')).toBe(0)
  })
  it('etiqueta periodos cruzando de año', () => {
    expect(etiquetaPeriodo(1, 1, 2025)).toBe('Ene 25')
    expect(etiquetaPeriodo(12, 7, 2025)).toBe('Jun 26')
  })
})

describe('numeroALetras / valorEnLetrasCOP', () => {
  it.each([
    [0, 'cero'],
    [1, 'uno'],
    [21, 'veintiuno'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [1000, 'mil'],
    [21000, 'veintiún mil'],
    [1_000_000, 'un millón'],
    [2_182_412, 'dos millones ciento ochenta y dos mil cuatrocientos doce'],
    [31_250_000, 'treinta y un millones doscientos cincuenta mil'],
    [1_001_000, 'un millón mil'],
  ])('%i → %s', (n, texto) => {
    expect(numeroALetras(n)).toBe(texto)
  })
  it('formatea el valor en pesos', () => {
    expect(valorEnLetrasCOP(2_182_412)).toBe(
      'DOS MILLONES CIENTO OCHENTA Y DOS MIL CUATROCIENTOS DOCE PESOS M/CTE',
    )
    expect(valorEnLetrasCOP(3_000_000)).toBe('TRES MILLONES DE PESOS M/CTE')
    expect(valorEnLetrasCOP(1)).toBe('UN PESO M/CTE')
  })
})

describe('calcularPrestamo', () => {
  const base: Prestamo = {
    id: 'p',
    miembroId: 'm',
    fecha: '2025-01-01',
    monto: 1_000_000,
    tasaMensual: 0.05,
    pagos: [],
  }
  it('causa interés simple hasta la fecha de corte si está abierto', () => {
    const r = calcularPrestamo(base, '2025-04-01')
    expect(r.interesesCausados).toBe(150_000)
    expect(r.deuda).toBe(1_150_000)
    expect(r.cerrado).toBe(false)
  })
  it('detiene los intereses al pagar todo el capital', () => {
    const r = calcularPrestamo(
      {
        ...base,
        pagos: [{ id: '1', fecha: '2025-03-01', capital: 1_000_000, intereses: 100_000 }],
      },
      '2025-12-01',
    )
    expect(r.interesesCausados).toBe(100_000)
    expect(r.deuda).toBe(0)
    expect(r.cerrado).toBe(true)
  })
  it('recalcula el interés sobre el saldo tras un abono parcial', () => {
    const r = calcularPrestamo(
      { ...base, pagos: [{ id: '1', fecha: '2025-02-01', capital: 400_000, intereses: 50_000 }] },
      '2025-04-01',
    )
    // 1 mes sobre 1.000.000 + 2 meses sobre 600.000
    expect(r.interesesCausados).toBe(50_000 + 60_000)
    expect(r.saldoCapital).toBe(600_000)
    expect(r.interesesPendientes).toBe(60_000)
  })
  it('respeta interesHasta en préstamos abiertos', () => {
    const r = calcularPrestamo({ ...base, interesHasta: '2025-02-01' }, '2025-12-01')
    expect(r.interesesCausados).toBe(50_000)
  })
})

describe('calcularPrestamo — los intereses no generan intereses', () => {
  const base: Prestamo = {
    id: 'p',
    miembroId: 'm',
    fecha: '2025-01-01',
    monto: 1_000_000,
    tasaMensual: 0.05,
    pagos: [],
  }
  const pagoCapital = { id: '1', fecha: '2025-03-01', capital: 1_000_000, intereses: 0 }

  it('con el capital pagado, los intereses pendientes quedan fijos aunque pase el tiempo', () => {
    const pronto = calcularPrestamo({ ...base, pagos: [pagoCapital] }, '2025-04-01')
    const muchoDespues = calcularPrestamo({ ...base, pagos: [pagoCapital] }, '2030-12-01')
    expect(pronto.interesesPendientes).toBe(100_000)
    expect(muchoDespues.interesesPendientes).toBe(100_000)
    expect(muchoDespues.deuda).toBe(100_000)
    expect(muchoDespues.soloInteresesPendientes).toBe(true)
  })

  it('un pago posterior solo de intereses no mueve la fecha de cierre ni causa más intereses', () => {
    const r = calcularPrestamo(
      {
        ...base,
        pagos: [pagoCapital, { id: '2', fecha: '2025-06-01', capital: 0, intereses: 40_000 }],
      },
      '2025-12-01',
    )
    expect(r.hasta).toBe('2025-03-01')
    expect(r.interesesCausados).toBe(100_000)
    expect(r.interesesPendientes).toBe(60_000)
    expect(r.deuda).toBe(60_000)
  })

  it('si debe capital, los intereses pendientes no entran en la base de cálculo', () => {
    // 2 meses sobre 1.000.000, sin pagar nada; luego 1 mes más: el interés crece solo sobre el capital
    const dosMeses = calcularPrestamo(base, '2025-03-01')
    const tresMeses = calcularPrestamo(base, '2025-04-01')
    expect(tresMeses.interesesCausados - dosMeses.interesesCausados).toBe(50_000)
  })

  it('al pagar todo, el préstamo queda saldado y sin marca de intereses pendientes', () => {
    const r = calcularPrestamo(
      { ...base, pagos: [{ ...pagoCapital, intereses: 100_000 }] },
      '2025-12-01',
    )
    expect(r.deuda).toBe(0)
    expect(r.soloInteresesPendientes).toBe(false)
  })
})

describe('liquidación — regresión contra el Excel NATILLERA ESTRADA', () => {
  const natillera = crearNatilleraEjemplo()
  const liq = liquidar(natillera, '2025-12-15')

  it('reparte los intereses causados del Excel ($9.395.000)', () => {
    expect(liq.totales.interesesCausados).toBe(9_395_000)
    expect(liq.totales.totalAportado).toBe(59_172_000)
    expect(liq.totales.fondoRifas).toBe(2_470_000)
  })

  it.each(PAGO_ESPERADO.map((v, i) => [i, v] as const))(
    'socio %i recibe exactamente lo del Excel',
    (i, esperado) => {
      expect(liq.socios[i]?.totalAPagar).toBe(esperado)
    },
  )

  it('el total a pagar coincide con la suma del Excel', () => {
    expect(liq.totales.totalAPagar).toBe(TOTAL_PAGO_ESPERADO)
  })

  it('identifica a los socios con saldo a cargo', () => {
    expect(liq.advertencias.some((a) => a.includes('RICARDO GIL'))).toBe(true)
    expect(liq.advertencias.some((a) => a.includes('VIVIANA ORLANDO'))).toBe(true)
  })

  it('el reparto no se desvía más de $1 por socio por redondeo', () => {
    expect(Math.abs(liq.totales.diferenciaRedondeo)).toBeLessThan(liq.socios.length)
  })
})

describe('liquidación — reglas', () => {
  it('multas no pagadas se deducen del aporte y se reparten entre participantes', () => {
    const n = crearNatilleraEjemplo()
    n.aportes = n.aportes.map((a) =>
      a.miembroId === 'demo-m1' && a.periodo === 1 ? { ...a, diasMora: 10 } : a,
    )
    const liq = liquidar(n)
    const socio1 = liq.socios[0]!
    expect(socio1.multasGeneradas).toBe(5_000)
    expect(socio1.deduccionMultas).toBe(5_000)
    expect(liq.totales.multasGeneradas).toBe(5_000)
    expect(socio1.rendimientoMultas).toBe(Math.round(5_000 / 23))
  })

  it('quien no participa en intereses no recibe rendimiento y sale de la base', () => {
    const n = crearNatilleraEjemplo()
    n.miembros[0]!.participaIntereses = false
    const liq = liquidar(n)
    expect(liq.socios[0]!.rendimientoIntereses).toBe(0)
    expect(liq.totales.aportesBaseIntereses).toBe(59_172_000 - 1_800_000)
  })

  it('bonificaciones y descuentos manuales afectan el total', () => {
    const n = crearNatilleraEjemplo()
    const antes = liquidar(n).socios[1]!.totalAPagar
    n.ajustes.push({
      id: 'x',
      miembroId: 'demo-m2',
      concepto: 'Premio',
      tipo: 'bonificacion',
      valor: 50_000,
    })
    n.ajustes.push({
      id: 'y',
      miembroId: 'demo-m2',
      concepto: 'Descuento',
      tipo: 'descuento',
      valor: 20_000,
    })
    expect(liquidar(n).socios[1]!.totalAPagar).toBe(antes + 30_000)
  })

  it('una natillera vacía no falla', () => {
    const n = crearNatilleraEjemplo()
    n.miembros = []
    n.aportes = []
    n.prestamos = []
    n.ajustes = []
    expect(liquidar(n).socios).toEqual([])
  })
})
