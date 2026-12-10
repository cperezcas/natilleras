import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from '@/domain/fixtures'
import { liquidar } from '@/domain/liquidacion'
import { COLUMNAS, crearListadoPDF, filtrarSocios } from './listado'

const n = crearNatilleraEjemplo()
const liq = liquidar(n, '2026-12-31')
const base = { elegidos: new Set<string>(), columnas: new Set<never>(), orden: 'tabla' as const }

describe('listado PDF', () => {
  it('filtra por saldo y por selección', () => {
    expect(filtrarSocios(liq.socios, { ...base, quien: 'todos' })).toHaveLength(liq.socios.length)
    const favor = filtrarSocios(liq.socios, { ...base, quien: 'favor' })
    expect(favor.every((s) => s.totalAPagar > 0)).toBe(true)
    const uno = liq.socios[0]!.miembroId
    const elegido = filtrarSocios(liq.socios, {
      ...base,
      quien: 'elegir',
      elegidos: new Set([uno]),
    })
    expect(elegido.map((s) => s.miembroId)).toEqual([uno])
  })

  it('ordena de mayor a menor', () => {
    const l = filtrarSocios(liq.socios, { ...base, quien: 'todos', orden: 'mayor' })
    for (let i = 1; i < l.length; i++)
      expect(l[i - 1]!.totalAPagar).toBeGreaterThanOrEqual(l[i]!.totalAPagar)
  })

  it('genera un PDF con todas las columnas', () => {
    const doc = crearListadoPDF(n, liq, {
      ...base,
      quien: 'todos',
      columnas: new Set(COLUMNAS.map((c) => c.id)),
    })
    expect(doc.getNumberOfPages()).toBeGreaterThan(0)
  })
})
