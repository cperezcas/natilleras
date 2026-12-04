import { describe, expect, it } from 'vitest'
import { crearNatilleraEjemplo } from '@/domain/fixtures'
import type { Aporte, Natillera } from '@/domain/types'
import { fusionarNatillera, iguales } from './fusionar'

const base = (): Natillera => ({ ...crearNatilleraEjemplo(), id: 'n1', creadaEn: '2026-01-01' })
const copia = (n: Natillera): Natillera => structuredClone(n)
const aporteDe = (n: Natillera, i: number, periodo: number): Aporte =>
  n.aportes.find((a) => a.miembroId === n.miembros[i]!.id && a.periodo === periodo) ?? {
    miembroId: n.miembros[i]!.id,
    periodo,
    monto: 0,
    rifaPagada: false,
    diasMora: 0,
    multaPagada: false,
  }
const conAporte = (n: Natillera, a: Aporte): Natillera => ({
  ...n,
  aportes: [
    ...n.aportes.filter((x) => !(x.miembroId === a.miembroId && x.periodo === a.periodo)),
    a,
  ],
})

describe('iguales', () => {
  it('ignora el orden de claves y las claves undefined', () => {
    expect(iguales({ a: 1, b: { c: 2 } }, { b: { c: 2 }, a: 1, z: undefined })).toBe(true)
    expect(iguales({ a: 1 }, { a: 2 })).toBe(false)
  })
})

describe('fusionarNatillera', () => {
  it('sin cambios locales el resultado es el remoto', () => {
    const b = base()
    const remoto = conAporte(b, { ...aporteDe(b, 0, 5), monto: 150_000 })
    expect(iguales(fusionarNatillera(b, copia(b), remoto), remoto)).toBe(true)
  })

  it('conserva aportes de socios distintos registrados a la vez', () => {
    const b = base()
    const local = conAporte(b, { ...aporteDe(b, 0, 5), monto: 150_000 })
    const remoto = conAporte(b, { ...aporteDe(b, 1, 5), monto: 99_000 })
    const r = fusionarNatillera(b, local, remoto)
    expect(r.aportes.find((a) => a.miembroId === b.miembros[0]!.id && a.periodo === 5)?.monto).toBe(
      150_000,
    )
    expect(r.aportes.find((a) => a.miembroId === b.miembros[1]!.id && a.periodo === 5)?.monto).toBe(
      99_000,
    )
  })

  it('si ambos editan el mismo aporte gana el cambio local', () => {
    const b = base()
    const local = conAporte(b, { ...aporteDe(b, 0, 5), monto: 111 })
    const remoto = conAporte(b, { ...aporteDe(b, 0, 5), monto: 222 })
    const r = fusionarNatillera(b, local, remoto)
    expect(r.aportes.find((a) => a.miembroId === b.miembros[0]!.id && a.periodo === 5)?.monto).toBe(
      111,
    )
  })

  it('fusiona campos distintos de un mismo socio', () => {
    const b = base()
    const id = b.miembros[0]!.id
    const local = {
      ...b,
      miembros: b.miembros.map((m) => (m.id === id ? { ...m, telefono: '300' } : m)),
    }
    const remoto = {
      ...b,
      miembros: b.miembros.map((m) => (m.id === id ? { ...m, email: 'a@b.co' } : m)),
    }
    const m = fusionarNatillera(b, local, remoto).miembros.find((x) => x.id === id)!
    expect(m.telefono).toBe('300')
    expect(m.email).toBe('a@b.co')
  })

  it('conserva pagos de un préstamo agregados por cada lado', () => {
    const b = base()
    const p = b.prestamos[0]!
    const pago = (id: string) => ({ id, fecha: '2026-06-01', capital: 1, intereses: 2 })
    const con = (n: Natillera, id: string): Natillera => ({
      ...n,
      prestamos: n.prestamos.map((x) =>
        x.id === p.id ? { ...x, pagos: [...x.pagos, pago(id)] } : x,
      ),
    })
    const r = fusionarNatillera(b, con(b, 'pago-local'), con(b, 'pago-remoto'))
    const ids = r.prestamos.find((x) => x.id === p.id)!.pagos.map((x) => x.id)
    expect(ids).toEqual(
      expect.arrayContaining([...p.pagos.map((x) => x.id), 'pago-local', 'pago-remoto']),
    )
  })

  it('si se borra un socio se descartan sus aportes, préstamos y ajustes', () => {
    const b = base()
    const id = b.miembros[0]!.id
    const local = { ...b, miembros: b.miembros.filter((m) => m.id !== id) }
    const remoto = conAporte(b, { ...aporteDe(b, 0, 12), monto: 5 })
    const r = fusionarNatillera(b, local, remoto)
    expect(r.miembros.some((m) => m.id === id)).toBe(false)
    expect(r.aportes.some((a) => a.miembroId === id)).toBe(false)
    expect(r.prestamos.some((p) => p.miembroId === id)).toBe(false)
  })

  it('si uno borra y el otro modifica un registro, se conserva el modificado', () => {
    const b = base()
    const id = b.miembros[2]!.id
    const local = { ...b, miembros: b.miembros.filter((m) => m.id !== id) }
    const remoto = {
      ...b,
      miembros: b.miembros.map((m) => (m.id === id ? { ...m, telefono: '555' } : m)),
    }
    expect(fusionarNatillera(b, local, remoto).miembros.find((m) => m.id === id)?.telefono).toBe(
      '555',
    )
  })

  it('toma los cambios remotos de configuración y los locales de otros campos', () => {
    const b = base()
    const local = { ...b, config: { ...b.config, ciudad: 'Medellín' } }
    const remoto = { ...b, nombre: 'Natillera 2026', config: { ...b.config, valorRifa: 20_000 } }
    const r = fusionarNatillera(b, local, remoto)
    expect(r.config.ciudad).toBe('Medellín')
    expect(r.config.valorRifa).toBe(20_000)
    expect(r.nombre).toBe('Natillera 2026')
  })
})
