import { describe, expect, it } from 'vitest'
import { useNatilleraStore } from '@/data/store'
import { crearNatilleraEjemplo } from './fixtures'
import { liquidar } from './liquidacion'
import { calcularPrestamo } from './loans'
import { resumirNatillera } from './resumen'
import type { Miembro, Natillera, Prestamo } from './types'

const externo: Miembro = {
  id: 'ext',
  nombre: 'PERSONA EXTERNA',
  documento: '',
  telefono: '',
  email: '',
  cuota: 0,
  participaMultas: false,
  participaRifas: false,
  participaIntereses: false,
  externo: true,
}
const prestamo: Prestamo = {
  id: 'pr-ext',
  miembroId: 'ext',
  fecha: '2025-03-01',
  monto: 1_000_000,
  tasaMensual: 0.05,
  pagos: [],
}
const base = (): Natillera => ({ ...crearNatilleraEjemplo(), id: 'n1', creadaEn: '2025-01-01' })
const conExterno = (): Natillera => {
  const n = base()
  return { ...n, miembros: [...n.miembros, externo], prestamos: [...n.prestamos, prestamo] }
}

describe('persona externa con préstamo', () => {
  it('los intereses de su préstamo se reparten entre los socios', () => {
    const sin = liquidar(base())
    const con = liquidar(conExterno())
    const interes = calcularPrestamo(prestamo, base().config.fechaCorte).interesesCausados
    expect(interes).toBeGreaterThan(0)
    const suma = (l: typeof sin) =>
      l.socios.filter((s) => !s.externo).reduce((t, s) => t + s.rendimientoIntereses, 0)
    // La diferencia es el interés del nuevo préstamo (± redondeo a pesos por socio).
    expect(Math.abs(suma(con) - suma(sin) - interes)).toBeLessThanOrEqual(30)
    expect(con.totales.interesesCausados).toBe(sin.totales.interesesCausados + interes)
  })

  it('no recibe repartos ni se le cobra gravamen, cuota de manejo o rifas no pagadas', () => {
    const e = liquidar(conExterno()).socios.find((s) => s.externo)!
    expect(e.rendimientoIntereses).toBe(0)
    expect(e.rendimientoRifas).toBe(0)
    expect(e.rendimientoMultas).toBe(0)
    expect(e.deduccionRifas).toBe(0)
    expect(e.gmf).toBe(0)
    expect(e.cuotaManejo).toBe(0)
  })

  it('su saldo es exactamente lo que debe por el préstamo', () => {
    const e = liquidar(conExterno()).socios.find((s) => s.externo)!
    const deuda = calcularPrestamo(prestamo, base().config.fechaCorte).deuda
    expect(e.deudaPrestamos).toBe(deuda)
    expect(e.totalAPagar).toBe(-deuda)
  })

  it('los socios que ya existían no cambian salvo por el reparto de intereses', () => {
    const sin = liquidar(base())
    const con = liquidar(conExterno())
    con.socios
      .filter((s) => !s.externo)
      .forEach((s, i) => {
        expect(s.aporteALiquidar).toBe(sin.socios[i]!.aporteALiquidar)
        expect(s.rendimientoRifas).toBe(sin.socios[i]!.rendimientoRifas)
        expect(s.totalAPagar).toBeGreaterThan(sin.socios[i]!.totalAPagar - 1)
      })
  })

  it('no cuenta como socio en el resumen', () => {
    expect(resumirNatillera(conExterno()).socios).toBe(resumirNatillera(base()).socios)
  })

  it('"marcar mes pagado" no le registra aportes', () => {
    const s = useNatilleraStore.getState()
    const id = s.crearNatillera({ nombre: 'T', anio: 2026 })
    s.agregarMiembro(id, { nombre: 'SOCIO', cuota: 100_000 })
    const extId = s.agregarMiembro(id, { nombre: 'EXT', cuota: 0, externo: true })
    s.marcarPeriodoPagado(id, 1)
    const n = useNatilleraStore.getState().natilleras.find((x) => x.id === id)!
    expect(n.aportes.some((a) => a.miembroId === extId)).toBe(false)
    expect(n.aportes).toHaveLength(1)
  })
})
