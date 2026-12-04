import { useState, type FormEvent } from 'react'
import { CalendarCheck, CheckCheck, Ticket, TriangleAlert, Users } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { aporteVacio, buscarAporte, resumirAportes } from '@/domain/aportes'
import { etiquetaPeriodo, nombreMes, periodoACalendario, todayIso } from '@/domain/dates'
import { formatCOP, formatNumero } from '@/domain/money'
import type { Aporte, ConfigNatillera, Miembro } from '@/domain/types'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { MoneyField, Switch, TextField } from '@/ui/Field'
import { cx } from '@/ui/cx'
import { Callout, EmptyState, LinkButtonLike, PageHeader } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { useNatilleraActual } from '../layout/useNatilleraActual'

interface Seleccion {
  miembro: Miembro
  periodo: number
}

function AporteDialog({
  natilleraId,
  sel,
  actual,
  config,
  anio,
  onClose,
}: {
  natilleraId: string
  sel: Seleccion
  actual: Aporte | undefined
  config: ConfigNatillera
  anio: number
  onClose: () => void
}) {
  const guardarAporte = useNatilleraStore((s) => s.guardarAporte)
  const notify = useToast()
  const inicial = actual ?? aporteVacio(sel.miembro.id, sel.periodo)
  const [monto, setMonto] = useState(inicial.monto)
  const [fecha, setFecha] = useState(inicial.fecha ?? '')
  const [rifa, setRifa] = useState(inicial.rifaPagada)
  const [mora, setMora] = useState(String(inicial.diasMora || ''))
  const [multaPagada, setMultaPagada] = useState(inicial.multaPagada)

  const dias = Math.min(366, Number(mora) || 0)
  const { mes, anio: a } = periodoACalendario(sel.periodo, config.mesInicio, anio)

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    guardarAporte(natilleraId, {
      miembroId: sel.miembro.id,
      periodo: sel.periodo,
      monto,
      fecha: fecha || undefined,
      rifaPagada: rifa,
      diasMora: dias,
      multaPagada: dias > 0 ? multaPagada : false,
    })
    notify('Aporte guardado.')
    onClose()
  }

  const limpiar = () => {
    guardarAporte(natilleraId, aporteVacio(sel.miembro.id, sel.periodo))
    notify('Aporte borrado.')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Aporte de ${nombreMes(mes)} ${a}`}
      description={sel.miembro.nombre}
      footer={
        <>
          {actual && (
            <Button variant="ghost" className="mr-auto text-danger-700" onClick={limpiar}>
              Borrar registro
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-aporte">
            Guardar
          </Button>
        </>
      }
    >
      <form id="form-aporte" onSubmit={guardar} className="grid gap-4">
        <div>
          <MoneyField label="Monto aportado" value={monto} onValueChange={setMonto} autoFocus />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setMonto(sel.miembro.cuota)}>
              Cuota completa · {formatCOP(sel.miembro.cuota)}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMonto(0)}>
              Sin pago
            </Button>
          </div>
        </div>
        <TextField
          label="Fecha de pago (opcional)"
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          max={todayIso()}
        />
        <Switch
          label="Pagó la rifa del mes"
          description={`${formatCOP(config.valorRifa)} que van al fondo de rifas.`}
          checked={rifa}
          onChange={setRifa}
        />
        <TextField
          label="Días de mora"
          inputMode="numeric"
          value={mora}
          onChange={(e) => setMora(e.target.value.replace(/\D/g, '').slice(0, 3))}
          hint={
            dias > 0
              ? `Multa: ${dias} × ${formatCOP(config.multaPorDia)} = ${formatCOP(dias * config.multaPorDia)}`
              : `Multa de ${formatCOP(config.multaPorDia)} por cada día de retraso.`
          }
          placeholder="0"
        />
        {dias > 0 && (
          <Switch
            label="La multa ya fue pagada en efectivo"
            description="Si no, se descontará de sus aportes al liquidar."
            checked={multaPagada}
            onChange={setMultaPagada}
          />
        )}
      </form>
    </Dialog>
  )
}

function Celda({
  aporte,
  cuota,
  onClick,
  nombre,
  etiqueta,
}: {
  aporte?: Aporte
  cuota: number
  onClick: () => void
  nombre: string
  etiqueta: string
}) {
  const monto = aporte?.monto ?? 0
  const estado = monto <= 0 ? 'pendiente' : monto >= cuota ? 'completo' : 'parcial'
  const textoEstado = { pendiente: 'sin pago', completo: 'pagado', parcial: 'pago parcial' }[estado]
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${nombre}, ${etiqueta}: ${textoEstado}${monto > 0 ? ` ${formatCOP(monto)}` : ''}${aporte?.rifaPagada ? ', rifa pagada' : ''}${aporte && aporte.diasMora > 0 ? `, ${aporte.diasMora} días de mora` : ''}`}
      className={cx(
        'relative flex h-12 w-full min-w-[4.9rem] flex-col items-center justify-center rounded-lg border text-[0.8rem] font-semibold transition-colors',
        estado === 'completo' && 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100',
        estado === 'parcial' && 'border-gold-300 bg-gold-100 text-gold-800 hover:bg-gold-300/60',
        estado === 'pendiente' &&
          'border-dashed border-line-strong bg-surface text-ink-muted hover:bg-sunken',
      )}
    >
      <span className="num leading-tight">{monto > 0 ? formatNumero(monto) : '—'}</span>
      <span className="flex items-center gap-1 text-[0.65rem] leading-tight font-medium">
        {aporte?.rifaPagada && (
          <span className="flex items-center gap-0.5" title="Rifa pagada">
            <Ticket size={10} aria-hidden /> R
          </span>
        )}
        {aporte && aporte.diasMora > 0 && (
          <span className="flex items-center gap-0.5 text-danger-700" title="Días de mora">
            <TriangleAlert size={10} aria-hidden /> {aporte.diasMora}d
          </span>
        )}
        {monto <= 0 && !aporte?.rifaPagada && <span>Pendiente</span>}
      </span>
    </button>
  )
}

export function AportesPage() {
  const { natillera: n, bloqueada, liquidada } = useNatilleraActual()
  const marcarPeriodoPagado = useNatilleraStore((s) => s.marcarPeriodoPagado)
  const notify = useToast()
  const [sel, setSel] = useState<Seleccion | null>(null)
  const periodos = Array.from({ length: n.config.periodos }, (_, i) => i + 1)

  if (n.miembros.length === 0) {
    return (
      <div className="fade-in">
        <PageHeader title="Aportes" subtitle="Registra lo que aporta cada socio, mes a mes." />
        <EmptyState
          icon={<Users size={28} />}
          title="Primero agrega a los socios"
          description="Los aportes se registran en una cuadrícula de socios por mes."
          action={<LinkButtonLike to={`/n/${n.id}/miembros`}>Ir a Miembros</LinkButtonLike>}
        />
      </div>
    )
  }

  const totalesPeriodo = periodos.map((p) =>
    n.aportes.filter((a) => a.periodo === p).reduce((s, a) => s + a.monto, 0),
  )
  const granTotal = totalesPeriodo.reduce((s, t) => s + t, 0)

  return (
    <div className="fade-in">
      <PageHeader
        title="Aportes"
        subtitle={`Toca una casilla para registrar el aporte, la rifa o los días de mora. Total: ${formatCOP(granTotal)}.`}
      />
      {liquidada && (
        <div className="mb-4">
          <Callout tone="warn">
            La natillera está liquidada: los aportes solo se pueden consultar.
          </Callout>
        </div>
      )}

      <div
        className="card scroll-x"
        role="region"
        aria-label="Cuadrícula de aportes por socio y mes"
        tabIndex={0}
      >
        <table className="w-full border-separate border-spacing-0">
          <caption className="sr-only">Aportes de cada socio por mes</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-20 min-w-36 md:min-w-44 border-b border-line bg-canvas px-3.5 py-3 text-left text-xs font-semibold tracking-wide text-ink-muted uppercase"
              >
                Socio
              </th>
              {periodos.map((p) => (
                <th
                  key={p}
                  scope="col"
                  className="border-b border-line bg-canvas px-1 py-2 text-center"
                >
                  <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">
                    {etiquetaPeriodo(p, n.config.mesInicio, n.anio)}
                  </span>
                  {!bloqueada && (
                    <button
                      type="button"
                      onClick={() => {
                        marcarPeriodoPagado(n.id, p)
                        notify(
                          `Se marcó ${etiquetaPeriodo(p, n.config.mesInicio, n.anio)} como pagado para quienes faltaban.`,
                        )
                      }}
                      aria-label={`Marcar todo ${etiquetaPeriodo(p, n.config.mesInicio, n.anio)} como pagado`}
                      title="Marcar todos como pagados"
                      className="mx-auto mt-1 flex size-8 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-100"
                    >
                      <CheckCheck size={16} aria-hidden />
                    </button>
                  )}
                </th>
              ))}
              <th
                scope="col"
                className="md:sticky md:right-0 md:z-20 min-w-32 border-b border-l border-line bg-canvas px-3.5 py-3 text-right text-xs font-semibold tracking-wide text-ink-muted uppercase"
              >
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {n.miembros
              .filter((m) => !m.externo)
              .map((m) => {
                const r = resumirAportes(m.id, n.aportes, n.config)
                return (
                  <tr key={m.id} className="group">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-b border-line bg-surface px-3.5 py-2 text-left group-hover:bg-canvas"
                    >
                      <span className="block text-sm leading-tight font-semibold">{m.nombre}</span>
                      <span className="hidden text-xs font-normal text-ink-muted sm:block">
                        Cuota {formatCOP(m.cuota)} · {r.mesesPagados}/{n.config.periodos} meses
                      </span>
                    </th>
                    {periodos.map((p) => (
                      <td key={p} className="border-b border-line px-1 py-1.5">
                        <Celda
                          aporte={buscarAporte(n.aportes, m.id, p)}
                          cuota={m.cuota}
                          nombre={m.nombre}
                          etiqueta={etiquetaPeriodo(p, n.config.mesInicio, n.anio)}
                          onClick={() => !bloqueada && setSel({ miembro: m, periodo: p })}
                        />
                      </td>
                    ))}
                    <td className="num md:sticky md:right-0 md:z-10 border-b border-l border-line bg-surface px-3.5 py-2 text-[0.95rem] font-bold group-hover:bg-canvas">
                      {formatCOP(r.totalAportado)}
                    </td>
                  </tr>
                )
              })}
          </tbody>
          <tfoot>
            <tr>
              <th
                scope="row"
                className="sticky left-0 z-10 bg-canvas px-3.5 py-3 text-left text-sm font-bold"
              >
                Total del mes
              </th>
              {totalesPeriodo.map((t, i) => (
                <td key={i} className="num bg-canvas px-2 py-3 text-xs font-bold">
                  {formatNumero(t)}
                </td>
              ))}
              <td className="num md:sticky md:right-0 md:z-10 border-l border-line bg-canvas px-3.5 py-3 text-[0.95rem] font-bold text-brand-800">
                {formatCOP(granTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ul
        className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted"
        aria-label="Leyenda"
      >
        <li className="flex items-center gap-2">
          <span className="size-4 rounded border border-brand-200 bg-brand-50" aria-hidden /> Cuota
          completa
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded border border-gold-300 bg-gold-100" aria-hidden /> Pago
          parcial
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded border border-dashed border-line-strong" aria-hidden />{' '}
          Pendiente
        </li>
        <li className="flex items-center gap-2">
          <Ticket size={14} aria-hidden /> R = rifa pagada
        </li>
        <li className="flex items-center gap-2">
          <TriangleAlert size={14} aria-hidden /> días de mora
        </li>
        <li className="flex items-center gap-2">
          <CalendarCheck size={14} aria-hidden /> ✓✓ marca el mes completo
        </li>
      </ul>

      {sel && (
        <AporteDialog
          key={`${sel.miembro.id}-${sel.periodo}`}
          natilleraId={n.id}
          sel={sel}
          actual={buscarAporte(n.aportes, sel.miembro.id, sel.periodo)}
          config={n.config}
          anio={n.anio}
          onClose={() => setSel(null)}
        />
      )}
    </div>
  )
}
