import type { Id, Miembro, Natillera, Rifa } from './types'

export interface ResumenRifa {
  rifaId: Id
  /** Socios entre quienes se asignan boletas y se reparte el rendimiento. */
  participantes: number
  boletasAsignadas: number
  /** Boletas vendidas registradas; 0 si la rifa aún no se cierra. */
  boletasVendidas: number
  boletasSinVender: number
  cerrada: boolean
  /** Lo que se podría recaudar si se vendieran todas las boletas. */
  recaudoPotencial: number
  recaudado: number
  valorPremio: number
  /** recaudado − premio (negativo si el premio superó lo recaudado). */
  rendimiento: number
  /** rendimiento ÷ participantes, redondeado a pesos. */
  porSocio: number
}

export const participantesRifas = (miembros: readonly Pick<Miembro, 'participaRifas'>[]): number =>
  miembros.filter((m) => m.participaRifas).length

export function resumirRifa(rifa: Rifa, participantes: number): ResumenRifa {
  const cerrada = rifa.boletasVendidas !== undefined
  const boletasAsignadas = participantes * rifa.boletasPorMiembro
  const boletasVendidas = rifa.boletasVendidas ?? 0
  const recaudado = boletasVendidas * rifa.valorBoleta
  const rendimiento = cerrada ? recaudado - rifa.valorPremio : 0
  return {
    rifaId: rifa.id,
    participantes,
    boletasAsignadas,
    boletasVendidas,
    boletasSinVender: Math.max(0, boletasAsignadas - boletasVendidas),
    cerrada,
    recaudoPotencial: boletasAsignadas * rifa.valorBoleta,
    recaudado,
    valorPremio: rifa.valorPremio,
    rendimiento,
    porSocio: participantes > 0 ? Math.round(rendimiento / participantes) : 0,
  }
}

/** Resúmenes de las rifas de la natillera, ordenadas por mes. */
export function resumirRifas(
  n: Pick<Natillera, 'rifas' | 'miembros'>,
): Array<{ rifa: Rifa; r: ResumenRifa }> {
  const participantes = participantesRifas(n.miembros)
  return [...(n.rifas ?? [])]
    .sort((a, b) => a.periodo - b.periodo || a.nombre.localeCompare(b.nombre))
    .map((rifa) => ({ rifa, r: resumirRifa(rifa, participantes) }))
}
