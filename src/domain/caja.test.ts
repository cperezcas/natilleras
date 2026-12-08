import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from './fixtures'
import { desgloseCaja, liquidar } from './liquidacion'

describe('desgloseCaja', () => {
  const liq = liquidar(crearNatilleraEjemplo(), '2026-12-31')
  const d = desgloseCaja(liq.socios)

  it('las líneas suman exactamente el neto y la caja', () => {
    expect(d.aportes + d.multas + d.rifas + d.intereses).toBe(d.subtotal)
    expect(
      d.subtotal + d.bonificaciones + d.premios - d.deudas - d.descuentos - d.gmf - d.cuotaManejo,
    ).toBe(d.neto)
    expect(d.neto + d.porCobrar).toBe(d.caja)
  })

  it('coincide con el total de la liquidación', () => {
    expect(d.neto).toBe(liq.totales.totalAPagar)
  })
})
