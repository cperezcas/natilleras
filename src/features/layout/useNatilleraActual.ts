import { useOutletContext } from 'react-router-dom'
import type { Natillera } from '@/domain/types'

export interface ContextoNatillera {
  natillera: Natillera
  /** No se puede modificar: está liquidada o se abrió con un enlace de solo lectura. */
  bloqueada: boolean
  /** Liquidada: los datos están congelados hasta reabrirla. */
  liquidada: boolean
  /** Se abrió con un enlace de solo lectura. */
  soloLectura: boolean
}

export const useNatilleraActual = () => useOutletContext<ContextoNatillera>()
