import { useState, type FormEvent } from 'react'
import { HandCoins, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { formatFechaCorta, todayIso } from '@/domain/dates'
import { calcularPrestamo } from '@/domain/loans'
import { formatCOP, formatPorcentaje } from '@/domain/money'
import type { Natillera, Prestamo } from '@/domain/types'
import { Button, IconButton } from '@/ui/Button'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
import { MoneyField, SelectField, TextField } from '@/ui/Field'
import {
  Badge,
  Callout,
  EmptyState,
  LinkButtonLike,
  PageHeader,
  Stat,
  TableWrap,
  td,
  th,
} from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { useNatilleraActual } from '../layout/useNatilleraActual'

function PrestamoDialog({
  n,
  prestamo,
  onClose,
}: {
  n: Natillera
  prestamo: Prestamo | null
  onClose: () => void
}) {
  const agregar = useNatilleraStore((s) => s.agregarPrestamo)
  const actualizar = useNatilleraStore((s) => s.actualizarPrestamo)
  const notify = useToast()
  const [miembroId, setMiembroId] = useState(prestamo?.miembroId ?? n.miembros[0]?.id ?? '')
  const [fecha, setFecha] = useState(prestamo?.fecha ?? todayIso())
  const [monto, setMonto] = useState(prestamo?.monto ?? 0)
  const [tasa, setTasa] = useState(
    String((prestamo?.tasaMensual ?? n.config.tasaInteresMensual) * 100),
  )
  const [hasta, setHasta] = useState(prestamo?.interesHasta ?? '')
  const [nota, setNota] = useState(prestamo?.nota ?? '')
  const [intento, setIntento] = useState(false)

  const tasaNum = Number(tasa.replace(',', '.'))
  const errMonto = intento && monto <= 0 ? 'Indica el valor del préstamo.' : undefined
  const errTasa = intento && !(tasaNum >= 0 && tasaNum <= 100) ? 'Tasa entre 0 y 100 %.' : undefined
  const errHasta = hasta && hasta < fecha ? 'No puede ser anterior al desembolso.' : undefined

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (monto <= 0 || !(tasaNum >= 0 && tasaNum <= 100) || errHasta || !miembroId) return
    const datos = {
      miembroId,
      fecha,
      monto,
      tasaMensual: tasaNum / 100,
      interesHasta: hasta || undefined,
      nota: nota.trim() || undefined,
    }
    if (prestamo) actualizar(n.id, prestamo.id, datos)
    else agregar(n.id, datos)
    notify(prestamo ? 'Préstamo actualizado.' : 'Préstamo registrado.')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={prestamo ? 'Editar préstamo' : 'Nuevo préstamo'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-prestamo">
            {prestamo ? 'Guardar cambios' : 'Registrar préstamo'}
          </Button>
        </>
      }
    >
      <form id="form-prestamo" onSubmit={guardar} noValidate className="grid gap-4">
        <SelectField label="Socio" value={miembroId} onChange={(e) => setMiembroId(e.target.value)}>
          {n.miembros.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField
            label="Valor del préstamo"
            value={monto}
            onValueChange={setMonto}
            error={errMonto}
            autoFocus
          />
          <TextField
            label="Fecha de desembolso"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Interés mensual (%)"
            inputMode="decimal"
            value={tasa}
            onChange={(e) => setTasa(e.target.value)}
            error={errTasa}
            hint="Interés simple sobre el saldo, mes de 30 días."
          />
          <TextField
            label="Calcular intereses hasta (opcional)"
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            error={errHasta}
            hint={`Si se deja vacío usa la fecha de corte (${formatFechaCorta(n.config.fechaCorte)}).`}
          />
        </div>
        <TextField
          label="Nota (opcional)"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          autoComplete="off"
        />
      </form>
    </Dialog>
  )
}

function DetalleDialog({
  n,
  prestamoId,
  bloqueada,
  onClose,
}: {
  n: Natillera
  prestamoId: string
  bloqueada: boolean
  onClose: () => void
}) {
  const agregarPago = useNatilleraStore((s) => s.agregarPago)
  const eliminarPago = useNatilleraStore((s) => s.eliminarPago)
  const notify = useToast()
  const p = n.prestamos.find((x) => x.id === prestamoId)
  const [fecha, setFecha] = useState(todayIso())
  const [capital, setCapital] = useState(0)
  const [intereses, setIntereses] = useState(0)
  if (!p) return null
  const socio = n.miembros.find((m) => m.id === p.miembroId)
  const r = calcularPrestamo(p, n.config.fechaCorte)

  const registrar = (e: FormEvent) => {
    e.preventDefault()
    if (capital <= 0 && intereses <= 0)
      return notify('Indica un valor de capital o de intereses.', 'error')
    agregarPago(n.id, p.id, { fecha, capital, intereses })
    setCapital(0)
    setIntereses(0)
    notify('Pago registrado.')
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={`Préstamo de ${socio?.nombre ?? 'socio'}`}
      description={`${formatCOP(p.monto)} desembolsados el ${formatFechaCorta(p.fecha)} · ${formatPorcentaje(p.tasaMensual, 2)} mensual`}
    >
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Intereses causados', r.interesesCausados],
          ['Intereses pagados', r.interesesPagados],
          ['Saldo de capital', r.saldoCapital],
          ['Deuda total', r.deuda],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-canvas p-3">
            <dt className="text-xs font-medium text-ink-muted">{k}</dt>
            <dd className="mt-0.5 text-lg font-bold">{formatCOP(v as number)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm text-ink-muted">
        {r.cerrado ? 'Capital pagado por completo el ' : 'Intereses causados hasta '}
        {formatFechaCorta(r.hasta)} ·{' '}
        {r.mesesCausados.toLocaleString('es-CO', { maximumFractionDigits: 2 })} meses.
      </p>
      {r.soloInteresesPendientes && (
        <p className="mt-1 text-sm font-medium text-ink-soft">
          Solo se deben {formatCOP(r.interesesPendientes)} de intereses. Esa cifra queda fija: no
          genera nuevos intereses.
        </p>
      )}

      <h3 className="mt-6 mb-2 font-semibold">Pagos registrados</h3>
      {p.pagos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">
          Todavía no hay pagos.
        </p>
      ) : (
        <TableWrap label="Pagos del préstamo">
          <table className="w-full min-w-[28rem]">
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th scope="col" className={th}>
                  Fecha
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Capital
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Intereses
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">Quitar</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...p.pagos]
                .sort((a, b) => a.fecha.localeCompare(b.fecha))
                .map((pg) => (
                  <tr key={pg.id}>
                    <td className={td}>{formatFechaCorta(pg.fecha)}</td>
                    <td className={`${td} num`}>{formatCOP(pg.capital)}</td>
                    <td className={`${td} num`}>{formatCOP(pg.intereses)}</td>
                    <td className={`${td} text-right`}>
                      {!bloqueada && (
                        <IconButton
                          label={`Quitar pago del ${formatFechaCorta(pg.fecha)}`}
                          onClick={() => eliminarPago(n.id, p.id, pg.id)}
                          className="text-danger-600"
                        >
                          <Trash2 size={18} aria-hidden />
                        </IconButton>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {!bloqueada && (
        <form onSubmit={registrar} className="mt-5 rounded-xl border border-line p-4">
          <h3 className="mb-3 font-semibold">Registrar un pago</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField
              label="Fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
            <MoneyField label="Abono a capital" value={capital} onValueChange={setCapital} />
            <MoneyField label="Pago de intereses" value={intereses} onValueChange={setIntereses} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={r.interesesPendientes <= 0}
              onClick={() => setIntereses(Math.max(0, r.interesesPendientes))}
            >
              Usar intereses pendientes · {formatCOP(Math.max(0, r.interesesPendientes))}
            </Button>
            <Button type="submit" icon={<Plus size={18} aria-hidden />}>
              Registrar pago
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}

export function PrestamosPage() {
  const { natillera: n, bloqueada } = useNatilleraActual()
  const eliminar = useNatilleraStore((s) => s.eliminarPrestamo)
  const notify = useToast()
  const [edicion, setEdicion] = useState<{ prestamo: Prestamo | null } | null>(null)
  const [detalle, setDetalle] = useState<string | null>(null)
  const [borrar, setBorrar] = useState<Prestamo | null>(null)
  const [filtroSocio, setFiltroSocio] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [orden, setOrden] = useState<'reciente' | 'antiguo' | 'socio'>('reciente')

  if (n.miembros.length === 0) {
    return (
      <div className="fade-in">
        <PageHeader title="Préstamos" />
        <EmptyState
          icon={<HandCoins size={28} />}
          title="Primero agrega a los socios"
          description="Los préstamos se asignan a un socio de la natillera."
          action={<LinkButtonLike to={`/n/${n.id}/miembros`}>Ir a Miembros</LinkButtonLike>}
        />
      </div>
    )
  }

  const nombreDe = (id: string) => n.miembros.find((m) => m.id === id)?.nombre ?? ''
  const todas = n.prestamos.map((p) => ({
    p,
    r: calcularPrestamo(p, n.config.fechaCorte),
    socio: n.miembros.find((m) => m.id === p.miembroId),
  }))
  const estadoDe = (r: { deuda: number; cerrado: boolean }) =>
    r.deuda <= 0 ? 'pagado' : r.cerrado ? 'debe' : 'activo'
  const filas = todas
    .filter(({ p }) => !filtroSocio || p.miembroId === filtroSocio)
    .filter(({ r }) => !filtroEstado || estadoDe(r) === filtroEstado)
    .sort((a, b) => {
      const porFecha = a.p.fecha.localeCompare(b.p.fecha)
      if (orden === 'socio')
        return nombreDe(a.p.miembroId).localeCompare(nombreDe(b.p.miembroId), 'es') || porFecha
      return orden === 'antiguo' ? porFecha : -porFecha
    })
  const sociosConPrestamo = n.miembros
    .filter((m) => n.prestamos.some((p) => p.miembroId === m.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const filtrando = !!filtroSocio || !!filtroEstado
  const tot = filas.reduce(
    (t, { r }) => ({
      saldo: t.saldo + Math.max(0, r.saldoCapital),
      causados: t.causados + r.interesesCausados,
      pagados: t.pagados + r.interesesPagados,
      deuda: t.deuda + r.deuda,
    }),
    { saldo: 0, causados: 0, pagados: 0, deuda: 0 },
  )

  return (
    <div className="fade-in">
      <PageHeader
        title="Préstamos"
        subtitle={`Interés ${formatPorcentaje(n.config.tasaInteresMensual, 2)} mensual · intereses causados hasta ${formatFechaCorta(n.config.fechaCorte)}`}
        actions={
          <Button
            icon={<Plus size={18} aria-hidden />}
            disabled={bloqueada}
            onClick={() => setEdicion({ prestamo: null })}
          >
            Nuevo préstamo
          </Button>
        }
      />

      <section
        aria-label="Totales de préstamos"
        className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        <Stat
          label={filtrando ? "Capital por cobrar (filtro)" : "Capital por cobrar"}
          value={formatCOP(tot.saldo)}
          icon={<Wallet size={20} className="text-brand-700" />}
        />
        <Stat label="Intereses causados" value={formatCOP(tot.causados)} />
        <Stat label="Intereses pagados" value={formatCOP(tot.pagados)} />
        <Stat
          tone="gold"
          label="Deuda total de socios"
          value={formatCOP(tot.deuda)}
          hint="Se descuenta al liquidar"
        />
      </section>

      {todas.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SelectField
            label="Socio"
            value={filtroSocio}
            onChange={(e) => setFiltroSocio(e.target.value)}
          >
            <option value="">Todos los socios</option>
            {sociosConPrestamo.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Estado"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="activo">Activo</option>
            <option value="debe">Debe intereses</option>
            <option value="pagado">Pagado</option>
          </SelectField>
          <SelectField
            label="Ordenar por"
            value={orden}
            onChange={(e) => setOrden(e.target.value as typeof orden)}
          >
            <option value="reciente">Fecha: más reciente primero</option>
            <option value="antiguo">Fecha: más antigua primero</option>
            <option value="socio">Socio (A–Z)</option>
          </SelectField>
        </div>
      )}

      {todas.length > 0 && filas.length === 0 ? (
        <EmptyState
          icon={<HandCoins size={28} />}
          title="Ningún préstamo coincide con el filtro"
          description="Cambia el socio o el estado para ver más."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setFiltroSocio('')
                setFiltroEstado('')
              }}
            >
              Quitar filtros
            </Button>
          }
        />
      ) : filas.length === 0 ? (
        <EmptyState
          icon={<HandCoins size={28} />}
          title="No hay préstamos registrados"
          description="Registra un préstamo para que la natillera cause intereses, que luego se reparten entre los socios."
          action={
            <Button
              icon={<Plus size={18} aria-hidden />}
              disabled={bloqueada}
              onClick={() => setEdicion({ prestamo: null })}
            >
              Registrar préstamo
            </Button>
          }
        />
      ) : (
        <TableWrap label="Tabla de préstamos">
          <table className="w-full min-w-[56rem]">
            <caption className="sr-only">Préstamos con intereses causados y deuda</caption>
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th scope="col" className={th}>
                  Socio
                </th>
                <th scope="col" className={th}>
                  Desembolso
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Monto
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Int. causados
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Pagado
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Deuda
                </th>
                <th scope="col" className={th}>
                  Estado
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filas.map(({ p, r, socio }) => (
                <tr key={p.id} className="hover:bg-canvas">
                  <th scope="row" className={`${td} text-left font-semibold`}>
                    {socio?.nombre ?? '—'}
                    {p.nota && (
                      <span className="block text-sm font-normal text-ink-muted">{p.nota}</span>
                    )}
                  </th>
                  <td className={td}>{formatFechaCorta(p.fecha)}</td>
                  <td className={`${td} num`}>{formatCOP(p.monto)}</td>
                  <td className={`${td} num`}>{formatCOP(r.interesesCausados)}</td>
                  <td className={`${td} num`}>{formatCOP(r.capitalPagado + r.interesesPagados)}</td>
                  <td className={`${td} num font-semibold ${r.deuda > 0 ? 'text-danger-700' : ''}`}>
                    {formatCOP(r.deuda)}
                  </td>
                  <td className={td}>
                    {r.deuda <= 0 ? (
                      <Badge tone="ok">Pagado</Badge>
                    ) : r.cerrado ? (
                      <Badge tone="danger">Debe intereses</Badge>
                    ) : (
                      <Badge tone="warn">Activo</Badge>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end">
                      <Button size="sm" variant="secondary" onClick={() => setDetalle(p.id)}>
                        Pagos
                      </Button>
                      <IconButton
                        label="Editar préstamo"
                        disabled={bloqueada}
                        onClick={() => setEdicion({ prestamo: p })}
                      >
                        <Pencil size={18} aria-hidden />
                      </IconButton>
                      <IconButton
                        label="Eliminar préstamo"
                        disabled={bloqueada}
                        onClick={() => setBorrar(p)}
                        className="text-danger-600"
                      >
                        <Trash2 size={18} aria-hidden />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      <div className="mt-6">
        <Callout title="¿Cómo se calculan los intereses?">
          Interés simple mensual sobre el saldo de capital, contando meses de 30 días (base 30/360),
          igual que en el Excel. Al pagar todo el capital los intereses se detienen; mientras haya
          saldo corren hasta la fecha de corte. Los intereses nunca generan intereses: si el socio
          paga el capital y queda debiendo intereses, esa cifra queda fija y se descuenta al
          liquidar. Los intereses causados se reparten entre los socios en proporción a sus aportes.
        </Callout>
      </div>

      {edicion && (
        <PrestamoDialog
          key={edicion.prestamo?.id ?? 'nuevo'}
          n={n}
          prestamo={edicion.prestamo}
          onClose={() => setEdicion(null)}
        />
      )}
      {detalle && (
        <DetalleDialog
          n={n}
          prestamoId={detalle}
          bloqueada={bloqueada}
          onClose={() => setDetalle(null)}
        />
      )}
      <ConfirmDialog
        open={borrar !== null}
        onCancel={() => setBorrar(null)}
        onConfirm={() => {
          if (borrar) {
            eliminar(n.id, borrar.id)
            notify('Préstamo eliminado.')
          }
          setBorrar(null)
        }}
        title="¿Eliminar este préstamo?"
        confirmLabel="Sí, eliminar"
        description="Se borrarán también sus pagos registrados. Esta acción no se puede deshacer."
      />
    </div>
  )
}
