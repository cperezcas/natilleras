import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from './fixtures'
import { liquidar } from './liquidacion'
import type { Natillera, Premio } from './types'

const base = (): Natillera => ({ ...crearNatilleraEjemplo(), id: 'n1', creadaEn: '2026-01-01' })
const premio = (extra: Partial<Premio>): Premio => ({
  id: 'p-test',
  fecha: '2026-06-01',
  descripcion: 'Premio de junio',
  valor: 300_000,
  ...extra,
})
const sinPremios = (): Natillera => ({ ...base(), premios: [] })

describe('premios de rifa con ganador', () => {
  it('un premio con ganador suma su valor al total a pagar del ganador', () => {
    const n = sinPremios()
    const ganador = n.miembros[3]!
    const antes = liquidar({ ...n, premios: [premio({})] }).socios[3]!
    const conGanador = liquidar({ ...n, premios: [premio({ ganadorId: ganador.id })] }).socios[3]!
    expect(conGanador.premiosGanados).toBe(300_000)
    expect(conGanador.premiosDetalle).toEqual([{ descripcion: 'Premio de junio', valor: 300_000 }])
    expect(conGanador.totalAPagar).toBe(antes.totalAPagar + 300_000)
  })

  it('no cambia lo de los demás socios ni el fondo repartido', () => {
    const n = sinPremios()
    const sinGanador = liquidar({ ...n, premios: [premio({})] })
    const conGanador = liquidar({ ...n, premios: [premio({ ganadorId: n.miembros[3]!.id })] })
    conGanador.socios.forEach((s, i) => {
      if (i !== 3) expect(s.totalAPagar).toBe(sinGanador.socios[i]!.totalAPagar)
      expect(s.rendimientoRifas).toBe(sinGanador.socios[i]!.rendimientoRifas)
    })
    expect(conGanador.totales.fondoRifas).toBe(sinGanador.totales.fondoRifas)
  })

  it('dos ganadores distintos reciben cada uno su premio', () => {
    const n = sinPremios()
    const [a, b] = [n.miembros[0]!, n.miembros[1]!]
    const liq = liquidar({
      ...n,
      premios: [
        premio({ id: 'p1', ganadorId: a.id, valor: 100_000 }),
        premio({ id: 'p2', ganadorId: b.id, valor: 250_000 }),
      ],
    })
    expect(liq.socios[0]!.premiosGanados).toBe(100_000)
    expect(liq.socios[1]!.premiosGanados).toBe(250_000)
  })

  it('un premio ya entregado en efectivo no se suma de nuevo', () => {
    const n = sinPremios()
    const liq = liquidar({
      ...n,
      premios: [premio({ ganadorId: n.miembros[0]!.id, entregado: true })],
    })
    expect(liq.socios[0]!.premiosGanados).toBe(0)
  })

  it('un premio sin ganador (datos anteriores) se comporta como antes', () => {
    const original = base()
    const liq = liquidar(original)
    expect(liq.socios.every((s) => s.premiosGanados === 0)).toBe(true)
  })

  it('un ganador que ya no es socio no rompe la liquidación', () => {
    const n = sinPremios()
    expect(() => liquidar({ ...n, premios: [premio({ ganadorId: 'no-existe' })] })).not.toThrow()
  })
})
