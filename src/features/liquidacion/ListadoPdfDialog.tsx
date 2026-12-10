import { useMemo, useState } from 'react'
import { FileDown } from 'lucide-react'
import { desgloseCaja } from '@/domain/liquidacion'
import { formatCOP } from '@/domain/money'
import type { Liquidacion, Natillera } from '@/domain/types'
import { COLUMNAS, filtrarSocios, type ColumnaId, type Orden, type Quien } from '@/pdf/listado'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/Field'
import { useToast } from '@/ui/Toast'

export function ListadoPdfDialog({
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
  const [quien, setQuien] = useState<Quien>('todos')
  const [orden, setOrden] = useState<Orden>('tabla')
  const [columnas, setColumnas] = useState<ReadonlySet<ColumnaId>>(new Set<ColumnaId>(['total']))
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set())
  const [buscar, setBuscar] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const filas = useMemo(
    () => filtrarSocios(liq.socios, { quien, elegidos, orden }),
    [liq.socios, quien, elegidos, orden],
  )
  const caja = desgloseCaja(filas).caja
  const visibles = liq.socios.filter((s) =>
    s.nombre.toLowerCase().includes(buscar.trim().toLowerCase()),
  )

  const alternar = <T,>(set: ReadonlySet<T>, v: T, on: boolean): Set<T> => {
    const n = new Set(set)
    if (on) n.add(v)
    else n.delete(v)
    return n
  }

  const descargar = async () => {
    setOcupado(true)
    try {
      const pdf = await import('@/pdf/listado')
      pdf.descargarListado(natillera, liq, { quien, elegidos, columnas, orden })
      notify('PDF descargado.')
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
      title="Descargar PDF"
      description="Elige a quién incluir y qué columnas mostrar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={<FileDown size={18} aria-hidden />}
            disabled={ocupado || filas.length === 0 || columnas.size === 0}
            onClick={descargar}
          >
            Descargar PDF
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
          <option value="todos">Todos</option>
          <option value="socios">Solo socios (sin personas externas)</option>
          <option value="favor">Solo los que tienen saldo a favor</option>
          <option value="deben">Solo los que deben</option>
          <option value="elegir">Elegir personas…</option>
        </SelectField>

        {quien === 'elegir' && (
          <div className="rounded-xl border border-line p-3">
            <TextField
              label="Buscar por nombre"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
            />
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setElegidos(new Set(visibles.map((s) => s.miembroId)))}
              >
                Marcar las que se ven
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setElegidos(new Set())}>
                Quitar todas
              </Button>
            </div>
            <ul className="mt-2 max-h-56 overflow-y-auto">
              {visibles.map((s) => (
                <li key={s.miembroId}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[0.95rem]">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={elegidos.has(s.miembroId)}
                      onChange={(e) =>
                        setElegidos(alternar(elegidos, s.miembroId, e.target.checked))
                      }
                    />
                    {s.nombre}
                    {s.externo ? ' (externo)' : ''}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <fieldset>
          <legend className="mb-1 text-[0.95rem] font-medium">Qué columnas mostrar</legend>
          <div className="grid grid-cols-2 gap-x-4">
            {[{ id: 'total' as ColumnaId, titulo: 'Total a pagar' }, ...COLUMNAS].map((c) => (
              <label
                key={c.id}
                className="flex min-h-10 cursor-pointer items-center gap-3 text-[0.95rem]"
              >
                <input
                  type="checkbox"
                  className="size-5"
                  checked={columnas.has(c.id)}
                  onChange={(e) => setColumnas(alternar(columnas, c.id, e.target.checked))}
                />
                {c.titulo}
              </label>
            ))}
          </div>
        </fieldset>

        <SelectField
          label="Orden"
          value={orden}
          onChange={(e) => setOrden(e.target.value as Orden)}
        >
          <option value="tabla">Como en la tabla</option>
          <option value="nombre">Por nombre (A–Z)</option>
          <option value="mayor">De mayor a menor total</option>
        </SelectField>

        <p className="rounded-xl bg-sunken p-3 text-sm text-ink-soft" aria-live="polite">
          {filas.length === 0
            ? 'Ninguna persona seleccionada.'
            : `${filas.length} de ${liq.socios.length} personas · saldos a favor: ${formatCOP(caja)}`}
        </p>
      </div>
    </Dialog>
  )
}
