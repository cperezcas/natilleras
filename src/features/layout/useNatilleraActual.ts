import { useOutletContext } from 'react-router-dom'
import type { Natillera } from '@/domain/types'

export interface ContextoNatillera {
  natillera: Natillera
  /** Una natillera liquidada está congelada: solo lectura. */
  bloqueada: boolean
}

export const useNatilleraActual = () => useOutletContext<ContextoNatillera>()
