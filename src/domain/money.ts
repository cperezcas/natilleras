const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})
const plain = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

/** `$ 1.800.000` — los negativos se muestran como `-$ 1.800.000`. */
export const formatCOP = (n: number): string => cop.format(Math.round(n))
export const formatNumero = (n: number): string => plain.format(Math.round(n))

export const formatPorcentaje = (ratio: number, decimales = 2): string =>
  `${(ratio * 100).toLocaleString('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  })} %`

export const redondear = (n: number): number => Math.round(n)

/** Convierte texto digitado (admite puntos y símbolos) en un entero no negativo. */
export function parseMonto(texto: string): number {
  const digits = texto.replace(/[^\d]/g, '')
  return digits === '' ? 0 : Number(digits)
}
