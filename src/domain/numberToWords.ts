const UNIDADES = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'once',
  'doce',
  'trece',
  'catorce',
  'quince',
  'dieciséis',
  'diecisiete',
  'dieciocho',
  'diecinueve',
  'veinte',
  'veintiuno',
  'veintidós',
  'veintitrés',
  'veinticuatro',
  'veinticinco',
  'veintiséis',
  'veintisiete',
  'veintiocho',
  'veintinueve',
]
const DECENAS = [
  '',
  '',
  '',
  'treinta',
  'cuarenta',
  'cincuenta',
  'sesenta',
  'setenta',
  'ochenta',
  'noventa',
]
const CENTENAS = [
  '',
  'ciento',
  'doscientos',
  'trescientos',
  'cuatrocientos',
  'quinientos',
  'seiscientos',
  'setecientos',
  'ochocientos',
  'novecientos',
]

/** 0–999. `apocopar` convierte "uno" en "un" (para "un mil", "un millón"). */
function menorAMil(n: number, apocopar: boolean): string {
  if (n === 100) return 'cien'
  const c = Math.floor(n / 100)
  const resto = n % 100
  const partes: string[] = []
  if (c > 0) partes.push(CENTENAS[c] as string)
  if (resto > 0) {
    if (resto < 30) {
      let palabra = UNIDADES[resto] as string
      if (apocopar) {
        if (resto === 1) palabra = 'un'
        else if (resto === 21) palabra = 'veintiún'
      }
      partes.push(palabra)
    } else {
      const d = Math.floor(resto / 10)
      const u = resto % 10
      let palabra = DECENAS[d] as string
      if (u > 0) {
        const unidad = u === 1 && apocopar ? 'un' : (UNIDADES[u] as string)
        palabra += ` y ${unidad}`
      }
      partes.push(palabra)
    }
  }
  return partes.join(' ')
}

/** Entero (0 a 999.999.999.999) en palabras, en minúsculas. */
export function numeroALetras(valor: number): string {
  if (!Number.isFinite(valor)) throw new RangeError('Número inválido')
  const n = Math.round(Math.abs(valor))
  if (n > 999_999_999_999) throw new RangeError('Número fuera de rango')
  if (n === 0) return 'cero'

  const milesDeMillones = Math.floor(n / 1_000_000_000)
  const millones = Math.floor((n % 1_000_000_000) / 1_000_000)
  const miles = Math.floor((n % 1_000_000) / 1_000)
  const unidades = n % 1_000
  const partes: string[] = []

  // Los miles de millones se leen como "N mil" + "millones".
  const totalMillones = milesDeMillones * 1000 + millones
  if (totalMillones > 0) {
    const mm = Math.floor(totalMillones / 1000)
    const mr = totalMillones % 1000
    if (mm > 0) partes.push(mm === 1 ? 'mil' : `${menorAMil(mm, true)} mil`)
    if (mr > 0) partes.push(menorAMil(mr, true))
    partes.push(totalMillones === 1 ? 'millón' : 'millones')
  }
  if (miles > 0) partes.push(miles === 1 ? 'mil' : `${menorAMil(miles, true)} mil`)
  if (unidades > 0) partes.push(menorAMil(unidades, false))
  return partes.join(' ')
}

/** "DOS MILLONES CIENTO OCHENTA Y DOS MIL CUATROCIENTOS DOCE PESOS M/CTE". */
export function valorEnLetrasCOP(valor: number): string {
  const n = Math.round(Math.abs(valor))
  const palabras = (n === 1 ? 'un' : numeroALetras(n)).toUpperCase()
  // "UN MILLÓN DE PESOS", "DOS MILLONES DE PESOS" cuando el valor es múltiplo exacto de un millón.
  const deMillones = n >= 1_000_000 && n % 1_000_000 === 0 ? ' DE' : ''
  const unidad = n === 1 ? 'PESO' : 'PESOS'
  return `${palabras}${deMillones} ${unidad} M/CTE`
}
