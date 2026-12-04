import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from './fixtures'
import { liquidar } from './liquidacion'
import { resumirRifa } from './rifas'
import type { Rifa } from './types'

const rifa = (extra: Partial<Rifa> = {}): Rifa => ({
  id: 'r1',
  nombre: 'Rifa de la nevera',
  periodo: 6,
  premio: 'Nevera',
  valorPremio: 2_000_000,
  boletasPorMiembro: 5,
  valorBoleta: 20_000,
  ...extra,
})

describe('resumirRifa', () => {
  it('una rifa sin boletas registradas no aporta rendimiento', () => {
    const r = resumirRifa(rifa(), 23)
    expect(r.cerrada).toBe(false)
    expect(r.boletasAsignadas).toBe(115)
    expect(r.recaudoPotencial).toBe(2_300_000)
    expect(r.rendimiento).toBe(0)
  })

  it('rendimiento = recaudado − premio, dividido entre los socios', () => {
    const r = resumirRifa(rifa({ boletasVendidas: 100 }), 23)
    expect(r.recaudado).toBe(2_000_000)
    expect(r.boletasSinVender).toBe(15)
    // 100 × 20.000 = 2.000.000 − 2.000.000 premio = 0
    expect(r.rendimiento).toBe(0)
    const ganancia = resumirRifa(rifa({ boletasVendidas: 115 }), 23)
    expect(ganancia.rendimiento).toBe(300_000)
    expect(ganancia.porSocio).toBe(Math.round(300_000 / 23))
  })

  it('el rendimiento puede ser negativo si el premio supera lo recaudado', () => {
    expect(resumirRifa(rifa({ boletasVendidas: 50 }), 23).rendimiento).toBe(-1_000_000)
  })

  it('sin socios participantes no divide por cero', () => {
    expect(resumirRifa(rifa({ boletasVendidas: 10 }), 0).porSocio).toBe(0)
  })
})

describe('liquidación con rifas por mes', () => {
  it('sin rifas el resultado es idéntico al anterior (datos existentes intactos)', () => {
    const n = crearNatilleraEjemplo()
    const sin = liquidar(n, '2025-12-15')
    const conVacio = liquidar({ ...n, rifas: undefined as never }, '2025-12-15')
    expect(conVacio.socios.map((s) => s.totalAPagar)).toEqual(sin.socios.map((s) => s.totalAPagar))
    expect(sin.totales.rendimientoRifasEventos).toBe(0)
    expect(sin.rifas).toEqual([])
  })

  it('reparte el rendimiento de las rifas cerradas entre los socios y suma al total', () => {
    const n = crearNatilleraEjemplo()
    const base = liquidar(n, '2025-12-15')
    n.rifas = [
      rifa({ boletasVendidas: 115 }), // +300.000
      rifa({ id: 'r2', nombre: 'Sin cerrar' }), // no cuenta
    ]
    const liq = liquidar(n, '2025-12-15')
    const parte = Math.round(300_000 / 23)
    expect(liq.totales.rendimientoRifasEventos).toBe(300_000)
    expect(liq.rifas).toHaveLength(1)
    liq.socios.forEach((s, i) => {
      const antes = base.socios[i]!
      expect(s.rendimientoRifasEventos).toBe(parte)
      expect(s.rendimientoRifas).toBe(antes.rendimientoRifas + parte)
      // el 4x1000 también se calcula sobre el nuevo subtotal
      expect(s.subtotal).toBe(antes.subtotal + parte)
    })
    expect(Math.abs(liq.totales.diferenciaRedondeo)).toBeLessThan(liq.socios.length)
  })

  it('una rifa con pérdida resta a todos y avisa', () => {
    const n = crearNatilleraEjemplo()
    n.rifas = [rifa({ boletasVendidas: 50 })] // −1.000.000
    const liq = liquidar(n, '2025-12-15')
    expect(liq.socios[0]!.rendimientoRifasEventos).toBe(Math.round(-1_000_000 / 23))
    expect(liq.advertencias.some((a) => a.includes('Rifa de la nevera'))).toBe(true)
  })

  it('quien no participa en rifas no recibe su parte ni cuenta como participante', () => {
    const n = crearNatilleraEjemplo()
    n.miembros[0]!.participaRifas = false
    n.rifas = [rifa({ boletasVendidas: 110 })] // 110×20.000 − 2.000.000 = 200.000
    const liq = liquidar(n, '2025-12-15')
    expect(liq.socios[0]!.rendimientoRifasEventos).toBe(0)
    expect(liq.socios[1]!.rendimientoRifasEventos).toBe(Math.round(200_000 / 22))
  })
})
