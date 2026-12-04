import { beforeEach, describe, expect, it } from 'vitest'
import { crearBackup, leerBackup } from './backup'
import { useNatilleraStore } from './store'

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
