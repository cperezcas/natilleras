import { useState } from 'react'
import { FileDown } from 'lucide-react'
import type { Liquidacion, Natillera } from '@/domain/types'
import type { FiltroSocio } from '@/pdf/recibo'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { SelectField } from '@/ui/Field'
import { useToast } from '@/ui/Toast'

type Quien = 'todos' | 'aportaron' | 'favor'
type Formato = 'carpeta' | 'unico'

const cargarPdf = () => import('@/pdf/recibo')

export function RecibosDialog({
  natillera,
  liq,
  open,
  onClose,
}: {
  natillera: Natillera
  liq: Liquidacion
  open: boolean
  onClose: () => void
}) {
  const notify = useToast()
  const [quien, setQuien] = useState<Quien>('aportaron')
  const [formato, setFormato] = useState<Formato>('carpeta')
  const [ocupado, setOcupado] = useState(false)

  const filtros: Record<Quien, FiltroSocio> = {
    todos: () => true,
    aportaron: (s) => !s.externo && s.totalAportado > 0,
    favor: (s) => s.totalAPagar > 0,
  }
  const cantidad = liq.socios.filter(filtros[quien]).length

  const descargar = async () => {
    setOcupado(true)
    try {
      const pdf = await cargarPdf()
      if (formato === 'carpeta') pdf.descargarRecibosZip(natillera, filtros[quien])
      else pdf.descargarTodosLosRecibos(natillera, filtros[quien])
      notify(
        formato === 'carpeta'
          ? 'Se descargó un ZIP con un recibo por persona. Descomprímelo y tendrás la carpeta.'
          : 'PDF con los recibos descargado.',
      )
      onClose()
    } catch {
      notify('No se pudo generar el PDF. Intenta de nuevo.', 'error')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Descargar recibos"
      description="Elige de quiénes y en qué formato."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={<FileDown size={18} aria-hidden />}
            disabled={ocupado || cantidad === 0}
            onClick={descargar}
          >
            Descargar
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <SelectField
          label="Quién"
          value={quien}
          onChange={(e) => setQuien(e.target.value as Quien)}
        >
          <option value="aportaron">Solo los que aportaron</option>
          <option value="favor">Solo los que tienen saldo a favor</option>
          <option value="todos">Todos (incluye personas externas)</option>
        </SelectField>
        <SelectField
          label="Formato"
          value={formato}
          onChange={(e) => setFormato(e.target.value as Formato)}
        >
          <option value="carpeta">Una carpeta con un PDF por persona (ZIP)</option>
          <option value="unico">Un solo PDF con todos los recibos</option>
        </SelectField>
        <p className="rounded-xl bg-sunken p-3 text-sm text-ink-soft" aria-live="polite">
          {cantidad === 0
            ? 'Ninguna persona cumple este filtro.'
            : `Se generarán ${cantidad} recibos de ${liq.socios.length} personas.`}
        </p>
      </div>
    </Dialog>
  )
}
