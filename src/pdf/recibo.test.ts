import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from '@/domain/fixtures'
import { liquidar } from '@/domain/liquidacion'
import { crearReciboPDF, crearRecibosPDF, nombreArchivoRecibo, numeroRecibo, pesos } from './recibo'

const liquidada = () => {
  const n = crearNatilleraEjemplo()
  return { ...n, estado: 'liquidada' as const, liquidacion: liquidar(n, '2025-12-15') }
}

describe('recibo de caja PDF', () => {
  it('formatea pesos con puntos de miles y negativos', () => {
    expect(pesos(2182412)).toBe('$ 2.182.412')
    expect(pesos(-260820)).toBe('-$ 260.820')
  })

  it('genera un PDF válido por socio, incluso con saldo a cargo', () => {
    const n = liquidada()
    for (const socio of n.liquidacion.socios) {
      const doc = crearReciboPDF(n, socio)
      const bytes = new Uint8Array(doc.output('arraybuffer'))
      expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-')
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    }
  })

  it('un PDF combinado tiene al menos una página por socio', () => {
    const n = liquidada()
    expect(crearRecibosPDF(n).getNumberOfPages()).toBeGreaterThanOrEqual(
      n.liquidacion.socios.length,
    )
  })

  it('numera y nombra los recibos', () => {
    const n = liquidada()
    const s = n.liquidacion.socios[3]!
    expect(numeroRecibo(n, s)).toBe('2025-004')
    expect(nombreArchivoRecibo(n, s)).toBe(
      'Recibo_Natillera_Estrada_2025_004_ANA_MARIA_ESTRADA.pdf',
    )
  })

  it('exige que la natillera esté liquidada', () => {
    const n = crearNatilleraEjemplo()
    const socio = liquidada().liquidacion.socios[0]!
    expect(() => crearReciboPDF(n, socio)).toThrow(/liquidada/)
  })
})

describe('filtro "aportaron"', () => {
  it('excluye a las personas externas y a quien no aportó', async () => {
    const { aportaron } = await import('./recibo')
    expect(aportaron({ externo: true, totalAportado: 0 } as never)).toBe(false)
    expect(aportaron({ externo: false, totalAportado: 0 } as never)).toBe(false)
    expect(aportaron({ externo: false, totalAportado: 100 } as never)).toBe(true)
  })
})
