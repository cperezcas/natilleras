import { crearNatilleraEjemplo as crearNatilleraEjemploV1 } from '@/domain/fixtures'
import { beforeEach, describe, expect, it } from 'vitest'
import { crearBackup, leerBackup } from './backup'
import { migrarEstado, useNatilleraStore, CLAVE_DATOS } from './store'

const get = () => useNatilleraStore.getState()
const nat = (id: string) => get().natilleras.find((n) => n.id === id)!

beforeEach(() => {
  localStorage.clear()
  useNatilleraStore.setState({ natilleras: [] })
})

describe('store de natilleras', () => {
  it('crea, agrega socios y registra aportes', () => {
    const id = get().crearNatillera({
      nombre: ' Familia ',
      anio: 2026,
      config: { cuotaBase: 50_000 },
    })
    expect(nat(id).nombre).toBe('Familia')
    const m = get().agregarMiembro(id, { nombre: 'ANA' })
    expect(nat(id).miembros[0]?.cuota).toBe(50_000)
    get().marcarPeriodoPagado(id, 1)
    expect(nat(id).aportes).toHaveLength(1)
    expect(nat(id).aportes[0]).toMatchObject({
      miembroId: m,
      periodo: 1,
      monto: 50_000,
      rifaPagada: true,
    })
    get().marcarPeriodoPagado(id, 1) // idempotente
    expect(nat(id).aportes).toHaveLength(1)
  })

  it('eliminar un socio borra sus datos asociados', () => {
    const id = get().cargarEjemplo()
    const antes = nat(id)
    const socio = antes.miembros.find((m) => m.nombre === 'CLAUDIA')!
    get().eliminarMiembro(id, socio.id)
    const despues = nat(id)
    expect(despues.aportes.some((a) => a.miembroId === socio.id)).toBe(false)
    expect(despues.prestamos.some((p) => p.miembroId === socio.id)).toBe(false)
  })

  it('liquidar congela la natillera y reabrir la libera', () => {
    const id = get().cargarEjemplo()
    get().liquidarNatillera(id)
    expect(nat(id).estado).toBe('liquidada')
    expect(nat(id).liquidacion?.socios).toHaveLength(23)
    const miembros = nat(id).miembros.length
    get().agregarMiembro(id, { nombre: 'NUEVO' }) // ignorado: está congelada
    expect(nat(id).miembros).toHaveLength(miembros)
    get().reabrirNatillera(id)
    expect(nat(id).estado).toBe('abierta')
    expect(nat(id).liquidacion).toBeUndefined()
  })

  it('respalda y restaura sin pérdida; rechaza archivos inválidos', () => {
    const id = get().cargarEjemplo()
    get().liquidarNatillera(id)
    const r = leerBackup(crearBackup(get().natilleras))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.natilleras[0]).toEqual(JSON.parse(JSON.stringify(nat(id))))
    expect(leerBackup('no es json').ok).toBe(false)
    expect(leerBackup('{"app":"otra"}').ok).toBe(false)
  })

  it('importar evita colisiones de id', () => {
    const id = get().cargarEjemplo()
    const copia = structuredClone(nat(id))
    expect(get().importar([copia])).toBe(1)
    expect(new Set(get().natilleras.map((n) => n.id)).size).toBe(2)
  })
})

describe('rifas en el store', () => {
  it('crea, cierra, corrige y elimina una rifa', () => {
    const id = get().crearNatillera({ nombre: 'Familia', anio: 2026 })
    const rifaId = get().agregarRifa(id, {
      nombre: 'Rifa',
      periodo: 3,
      premio: 'Nevera',
      valorPremio: 1_000_000,
      boletasPorMiembro: 4,
      valorBoleta: 10_000,
    })
    expect(nat(id).rifas[0]?.id).toBe(rifaId)
    expect(nat(id).rifas[0]?.boletasVendidas).toBeUndefined()
    get().registrarVentaRifa(id, rifaId, 30)
    expect(nat(id).rifas[0]?.boletasVendidas).toBe(30)
    get().registrarVentaRifa(id, rifaId, 0) // 0 vendidas es válido y distinto de "sin cerrar"
    expect(nat(id).rifas[0]?.boletasVendidas).toBe(0)
    get().eliminarRifa(id, rifaId)
    expect(nat(id).rifas).toHaveLength(0)
  })

  it('una natillera liquidada no permite tocar sus rifas', () => {
    const id = get().cargarEjemplo()
    const rifaId = get().agregarRifa(id, {
      nombre: 'R',
      periodo: 1,
      premio: 'P',
      valorPremio: 1,
      boletasPorMiembro: 1,
      valorBoleta: 1,
    })
    get().liquidarNatillera(id)
    get().eliminarRifa(id, rifaId)
    get().registrarVentaRifa(id, rifaId, 5)
    expect(nat(id).rifas).toHaveLength(1)
    expect(nat(id).rifas[0]?.boletasVendidas).toBeUndefined()
  })
})

describe('migración de datos existentes (v1 → v2)', () => {
  const v1 = () => {
    const { rifas: _omitida, ...sinRifas } = crearNatilleraEjemploV1()
    void _omitida
    return sinRifas
  }

  it('conserva TODOS los datos y solo agrega las rifas vacías', () => {
    const original = v1()
    const migrado = migrarEstado({ natilleras: [original] })
    const n = migrado.natilleras[0]!
    expect(n.rifas).toEqual([])
    const { rifas: _r, ...resto } = n
    void _r
    expect(resto).toEqual(original)
  })

  it('no toca natilleras que ya tienen rifas', () => {
    const conRifas = {
      ...crearNatilleraEjemploV1(),
      rifas: [
        {
          id: 'x',
          nombre: 'R',
          periodo: 1,
          premio: 'P',
          valorPremio: 1,
          boletasPorMiembro: 1,
          valorBoleta: 1,
        },
      ],
    }
    expect(migrarEstado({ natilleras: [conRifas] }).natilleras[0]?.rifas).toHaveLength(1)
  })

  it('tolera estados vacíos o corruptos sin lanzar', () => {
    expect(migrarEstado(null)).toEqual({ natilleras: [] })
    expect(migrarEstado({})).toEqual({ natilleras: [] })
  })

  it('al hidratar datos v1 desde localStorage guarda un respaldo intacto y conserva todo', async () => {
    const original = JSON.stringify({ state: { natilleras: [v1()] }, version: 1 })
    localStorage.setItem(CLAVE_DATOS, original)
    await useNatilleraStore.persist.rehydrate()
    expect(localStorage.getItem(`${CLAVE_DATOS}:respaldo-v1`)).toBe(original)
    const n = get().natilleras[0]!
    expect(n.miembros).toHaveLength(23)
    expect(n.rifas).toEqual([])
  })

  it('un respaldo JSON anterior a las rifas se sigue pudiendo importar', () => {
    const viejo = JSON.stringify({
      app: 'natilleras',
      version: 1,
      exportadoEn: '2025-12-01T00:00:00Z',
      natilleras: [v1()],
    })
    const r = leerBackup(viejo)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.natilleras[0]?.rifas).toEqual([])
  })
})
