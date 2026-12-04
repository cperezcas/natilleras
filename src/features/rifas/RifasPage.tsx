import { useState, type FormEvent } from 'react'
import { Gift, Pencil, Plus, Scale, Ticket, Trash2 } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { formatFechaCorta, nombreMes, periodoACalendario, todayIso } from '@/domain/dates'
import { formatCOP, formatNumero, parseMonto } from '@/domain/money'
import { participantesRifas, resumirRifa, resumirRifas, type ResumenRifa } from '@/domain/rifas'
import type { Natillera, Rifa } from '@/domain/types'
import { Button, IconButton } from '@/ui/Button'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
import { MoneyField, SelectField, Switch, TextField } from '@/ui/Field'
import { Badge, Callout, EmptyState, PageHeader, Stat } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { useNatilleraActual } from '../layout/useNatilleraActual'

const mesDe = (n: Natillera, periodo: number) => {
  const { mes, anio } = periodoACalendario(periodo, n.config.mesInicio, n.anio)
  const nombre = nombreMes(mes)
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`
}

/** Resultado en vivo de una rifa: se usa en los diálogos para que el cálculo sea transparente. */
function Calculo({ r, valorBoleta }: { r: ResumenRifa; valorBoleta: number }) {
  const filas: Array<[string, string, boolean?]> = [
    [
      `Recaudado (${formatNumero(r.boletasVendidas)} boletas × ${formatCOP(valorBoleta)})`,
      formatCOP(r.recaudado),
    ],
    ['Premio', `- ${formatCOP(r.valorPremio)}`],
    ['Rendimiento de la rifa', formatCOP(r.rendimiento), true],
    [`Para cada uno de los ${r.participantes} socios`, formatCOP(r.porSocio), true],
  ]
  return (
    <dl className="rounded-xl bg-canvas p-3.5 text-[0.95rem]">
      {filas.map(([k, v, fuerte]) => (
        <div key={k} className={`flex justify-between gap-4 py-1 ${fuerte ? 'font-bold' : ''}`}>
          <dt>{k}</dt>
          <dd className={`num ${v.startsWith('-') && fuerte ? 'text-danger-700' : ''}`}>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function RifaDialog({
  n,
  rifa,
  onClose,
}: {
  n: Natillera
  rifa: Rifa | null
  onClose: () => void
}) {
  const agregar = useNatilleraStore((s) => s.agregarRifa)
  const actualizar = useNatilleraStore((s) => s.actualizarRifa)
  const notify = useToast()
  const [nombre, setNombre] = useState(rifa?.nombre ?? '')
  const [periodo, setPeriodo] = useState(String(rifa?.periodo ?? 1))
  const [premio, setPremio] = useState(rifa?.premio ?? '')
  const [valorPremio, setValorPremio] = useState(rifa?.valorPremio ?? 0)
  const [boletas, setBoletas] = useState(String(rifa?.boletasPorMiembro ?? ''))
  const [valorBoleta, setValorBoleta] = useState(rifa?.valorBoleta ?? 0)
  const [intento, setIntento] = useState(false)

  const nBoletas = Number(boletas) || 0
  const socios = participantesRifas(n.miembros)
  const errNombre = intento && nombre.trim() === '' ? 'Ponle un nombre a la rifa.' : undefined
  const errPremio = intento && premio.trim() === '' ? 'Describe el premio.' : undefined
  const errValorPremio = intento && valorPremio <= 0 ? 'Indica el valor del premio.' : undefined
  const errBoletas = intento && nBoletas <= 0 ? 'Debe ser al menos 1.' : undefined
  const errValorBoleta = intento && valorBoleta <= 0 ? 'Indica el valor de la boleta.' : undefined
  const asignadas = socios * nBoletas
  const hayError =
    nombre.trim() === '' ||
    premio.trim() === '' ||
    valorPremio <= 0 ||
    nBoletas <= 0 ||
    valorBoleta <= 0

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (hayError) return
    const datos = {
      nombre: nombre.trim(),
      periodo: Number(periodo),
      premio: premio.trim(),
      valorPremio,
      boletasPorMiembro: nBoletas,
      valorBoleta,
    }
    if (rifa) actualizar(n.id, rifa.id, datos)
    else agregar(n.id, datos)
    notify(rifa ? 'Rifa actualizada.' : 'Rifa creada.')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={rifa ? 'Editar rifa' : 'Nueva rifa'}
      description="Se asocia a un mes y se reparte entre los socios al liquidar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-rifa">
            {rifa ? 'Guardar cambios' : 'Crear rifa'}
          </Button>
        </>
      }
    >
      <form id="form-rifa" onSubmit={guardar} noValidate className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <TextField
            label="Nombre de la rifa"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            error={errNombre}
            placeholder="Ej. Rifa de la nevera"
            autoFocus
            autoComplete="off"
          />
          <SelectField label="Mes" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            {Array.from({ length: n.config.periodos }, (_, i) => i + 1).map((p) => (
              <option key={p} value={p}>
                {mesDe(n, p)}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Premio"
            value={premio}
            onChange={(e) => setPremio(e.target.value)}
            error={errPremio}
            placeholder="Ej. Televisor 50 pulgadas"
            autoComplete="off"
          />
          <MoneyField
            label="Valor del premio"
            value={valorPremio}
            onValueChange={setValorPremio}
            error={errValorPremio}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Boletas por miembro"
            inputMode="numeric"
            value={boletas}
            onChange={(e) => setBoletas(e.target.value.replace(/\D/g, '').slice(0, 4))}
            error={errBoletas}
            hint="Cuántas boletas debe vender o comprar cada socio."
          />
          <MoneyField
            label="Valor de cada boleta"
            value={valorBoleta}
            onValueChange={setValorBoleta}
            error={errValorBoleta}
          />
        </div>
        {nBoletas > 0 && valorBoleta > 0 && (
          <p className="rounded-xl bg-brand-50 p-3 text-sm text-ink-soft">
            {socios} socios × {nBoletas} boletas ={' '}
            <strong>{formatNumero(asignadas)} boletas</strong>. Si se venden todas se recaudan{' '}
            <strong>{formatCOP(asignadas * valorBoleta)}</strong>.
          </p>
        )}
      </form>
    </Dialog>
  )
}

function VentasDialog({ n, rifa, onClose }: { n: Natillera; rifa: Rifa; onClose: () => void }) {
  const registrar = useNatilleraStore((s) => s.registrarVentaRifa)
  const notify = useToast()
  const socios = participantesRifas(n.miembros)
  const asignadas = socios * rifa.boletasPorMiembro
  const [vendidas, setVendidas] = useState(
    rifa.boletasVendidas !== undefined ? String(rifa.boletasVendidas) : '',
  )
  const cantidad = vendidas === '' ? 0 : parseMonto(vendidas)
  const excede = cantidad > asignadas
  const previa = resumirRifa({ ...rifa, boletasVendidas: cantidad }, socios)

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    if (vendidas === '' || excede) return
    registrar(n.id, rifa.id, cantidad)
    notify(`Rifa cerrada: ${formatCOP(previa.rendimiento)} de rendimiento.`)
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Cerrar rifa: ${rifa.nombre}`}
      description={`${mesDe(n, rifa.periodo)} · premio ${rifa.premio} (${formatCOP(rifa.valorPremio)})`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-ventas" disabled={vendidas === '' || excede}>
            Guardar ventas
          </Button>
        </>
      }
    >
      <form id="form-ventas" onSubmit={guardar} className="grid gap-4" noValidate>
        <div>
          <TextField
            label="Boletas vendidas"
            inputMode="numeric"
            value={vendidas}
            onChange={(e) => setVendidas(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={
              excede
                ? `No puede superar las ${formatNumero(asignadas)} boletas asignadas.`
                : undefined
            }
            hint={`De ${formatNumero(asignadas)} boletas asignadas (${socios} socios × ${rifa.boletasPorMiembro}).`}
            autoFocus
          />
          <div className="mt-2">
            <Button size="sm" variant="secondary" onClick={() => setVendidas(String(asignadas))}>
              Se vendieron todas ({formatNumero(asignadas)})
            </Button>
          </div>
        </div>
        <Calculo r={previa} valorBoleta={rifa.valorBoleta} />
        {previa.rendimiento < 0 && (
          <Callout tone="warn">
            El premio supera lo recaudado: la diferencia se descontará entre los socios al liquidar.
          </Callout>
        )}
      </form>
    </Dialog>
  )
}

function TarjetaRifa({
  n,
  rifa,
  r,
  bloqueada,
  onVentas,
  onEditar,
  onBorrar,
}: {
  n: Natillera
  rifa: Rifa
  r: ResumenRifa
  bloqueada: boolean
  onVentas: () => void
  onEditar: () => void
  onBorrar: () => void
}) {
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{rifa.nombre}</h3>
          <p className="text-sm text-ink-muted">
            {mesDe(n, rifa.periodo)} · Premio: {rifa.premio} ({formatCOP(rifa.valorPremio)})
          </p>
        </div>
        {r.cerrada ? <Badge tone="ok">Cerrada</Badge> : <Badge tone="warn">Por cerrar</Badge>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-ink-muted">Boletas por socio</dt>
          <dd className="mt-0.5 text-base font-semibold">
            {rifa.boletasPorMiembro} × {formatCOP(rifa.valorBoleta)}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Boletas asignadas</dt>
          <dd className="mt-0.5 text-base font-semibold">{formatNumero(r.boletasAsignadas)}</dd>
        </div>
        {r.cerrada ? (
          <>
            <div>
              <dt className="text-ink-muted">Vendidas / recaudado</dt>
              <dd className="mt-0.5 text-base font-semibold">
                {formatNumero(r.boletasVendidas)} · {formatCOP(r.recaudado)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Rendimiento · por socio</dt>
              <dd
                className={`mt-0.5 text-base font-bold ${r.rendimiento < 0 ? 'text-danger-700' : 'text-brand-800'}`}
              >
                {formatCOP(r.rendimiento)} · {formatCOP(r.porSocio)}
              </dd>
            </div>
          </>
        ) : (
          <div className="col-span-2">
            <dt className="text-ink-muted">Recaudo si se venden todas</dt>
            <dd className="mt-0.5 text-base font-semibold">{formatCOP(r.recaudoPotencial)}</dd>
          </div>
        )}
      </dl>
      {!bloqueada && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button
            size="sm"
            variant={r.cerrada ? 'secondary' : 'primary'}
            icon={<Ticket size={16} aria-hidden />}
            onClick={onVentas}
          >
            {r.cerrada ? 'Corregir boletas vendidas' : 'Registrar boletas vendidas'}
          </Button>
          <IconButton label={`Editar ${rifa.nombre}`} onClick={onEditar}>
            <Pencil size={18} aria-hidden />
          </IconButton>
          <IconButton
            label={`Eliminar ${rifa.nombre}`}
            onClick={onBorrar}
            className="text-danger-600"
          >
            <Trash2 size={18} aria-hidden />
          </IconButton>
        </div>
      )}
    </li>
  )
}

export function RifasPage() {
  const { natillera: n, bloqueada, liquidada } = useNatilleraActual()
  const s = useNatilleraStore()
  const notify = useToast()
  const [edicion, setEdicion] = useState<{ rifa: Rifa | null } | null>(null)
  const [ventas, setVentas] = useState<Rifa | null>(null)
  const [borrar, setBorrar] = useState<Rifa | null>(null)

  const rifas = resumirRifas(n)
  const cerradas = rifas.filter(({ r }) => r.cerrada)
  const totalRecaudado = cerradas.reduce((t, { r }) => t + r.recaudado, 0)
  const totalPremios = cerradas.reduce((t, { r }) => t + r.valorPremio, 0)
  const totalRendimiento = cerradas.reduce((t, { r }) => t + r.rendimiento, 0)

  const [pFecha, setPFecha] = useState(todayIso())
  const [pDesc, setPDesc] = useState('')
  const [pValor, setPValor] = useState(0)
  const [pGanador, setPGanador] = useState('')
  const [aMiembro, setAMiembro] = useState(n.miembros[0]?.id ?? '')
  const [aTipo, setATipo] = useState<'descuento' | 'bonificacion'>('descuento')
  const [aConcepto, setAConcepto] = useState('')
  const [aValor, setAValor] = useState(0)

  const addPremio = (e: FormEvent) => {
    e.preventDefault()
    if (pDesc.trim() === '' || pValor <= 0)
      return notify('Describe el premio e indica su valor.', 'error')
    s.agregarPremio(n.id, {
      fecha: pFecha,
      descripcion: pDesc.trim(),
      valor: pValor,
      ...(pGanador ? { ganadorId: pGanador } : {}),
    })
    setPDesc('')
    setPValor(0)
    setPGanador('')
    notify('Premio registrado.')
  }
  const addAjuste = (e: FormEvent) => {
    e.preventDefault()
    if (!aMiembro || aConcepto.trim() === '' || aValor <= 0)
      return notify('Elige el socio, el concepto y el valor.', 'error')
    s.agregarAjuste(n.id, {
      miembroId: aMiembro,
      tipo: aTipo,
      concepto: aConcepto.trim(),
      valor: aValor,
    })
    setAConcepto('')
    setAValor(0)
    notify('Ajuste registrado.')
  }
  const totalPremiosMensuales = n.premios.reduce((t, p) => t + p.valor, 0)

  return (
    <div className="fade-in">
      <PageHeader
        title="Rifas y premios"
        subtitle="Cada rifa se asocia a un mes; lo que sobra después del premio se reparte entre los socios."
        actions={
          <Button
            icon={<Plus size={18} aria-hidden />}
            disabled={bloqueada || n.miembros.length === 0}
            onClick={() => setEdicion({ rifa: null })}
          >
            Nueva rifa
          </Button>
        }
      />
      {liquidada && (
        <div className="mb-4">
          <Callout tone="warn">La natillera está liquidada: solo consulta.</Callout>
        </div>
      )}

      {cerradas.length > 0 && (
        <section
          aria-label="Totales de rifas"
          className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          <Stat label="Rifas cerradas" value={`${cerradas.length} de ${rifas.length}`} />
          <Stat label="Recaudado en boletas" value={formatCOP(totalRecaudado)} />
          <Stat label="Premios entregados" value={formatCOP(totalPremios)} />
          <Stat
            tone="brand"
            label="Rendimiento a repartir"
            value={formatCOP(totalRendimiento)}
            hint={`${formatCOP(Math.round(totalRendimiento / Math.max(1, participantesRifas(n.miembros))))} por socio`}
          />
        </section>
      )}

      {rifas.length === 0 ? (
        <EmptyState
          icon={<Ticket size={28} />}
          title="Aún no hay rifas"
          description="Crea una rifa para un mes: define el premio, cuántas boletas tiene cada socio y su valor. Al final registras cuántas se vendieron y el rendimiento se reparte entre todos."
          action={
            n.miembros.length === 0 ? undefined : (
              <Button
                icon={<Plus size={18} aria-hidden />}
                disabled={bloqueada}
                onClick={() => setEdicion({ rifa: null })}
              >
                Crear la primera rifa
              </Button>
            )
          }
        />
      ) : (
        <ul className="grid gap-4">
          {rifas.map(({ rifa, r }) => (
            <TarjetaRifa
              key={rifa.id}
              n={n}
              rifa={rifa}
              r={r}
              bloqueada={bloqueada}
              onVentas={() => setVentas(rifa)}
              onEditar={() => setEdicion({ rifa })}
              onBorrar={() => setBorrar(rifa)}
            />
          ))}
        </ul>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="h-premios">
          <h2 id="h-premios" className="flex items-center gap-2 text-lg font-semibold">
            <Gift size={20} className="text-gold-500" aria-hidden /> Premios de las rifas mensuales
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-muted">
            Para la rifa mensual de cada aporte (la boleta que se marca con “R” en Aportes): estos
            premios se restan de ese fondo. Total:{' '}
            <strong>{formatCOP(totalPremiosMensuales)}</strong>. Elige el <strong>ganador</strong>{' '}
            de cada premio para que su valor aparezca como “por entregar” en su liquidación y
            recibo.
          </p>
          <ul className="grid gap-2">
            {n.premios.map((p) => (
              <li key={p.id} className="rounded-xl bg-canvas px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    <span className="block font-medium">{p.descripcion}</span>
                    <span className="text-sm text-ink-muted">{formatFechaCorta(p.fecha)}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <strong>{formatCOP(p.valor)}</strong>
                    {!bloqueada && (
                      <IconButton
                        label={`Eliminar premio ${p.descripcion}`}
                        onClick={() => s.eliminarPremio(n.id, p.id)}
                        className="text-danger-600"
                      >
                        <Trash2 size={18} aria-hidden />
                      </IconButton>
                    )}
                  </span>
                </div>
                {n.miembros.length > 0 && (
                  <div className="mt-2 grid gap-1 border-t border-line pt-2">
                    <SelectField
                      label={`Ganador de “${p.descripcion}”`}
                      value={
                        n.miembros.some((m) => m.id === p.ganadorId) ? (p.ganadorId ?? '') : ''
                      }
                      disabled={bloqueada}
                      onChange={(e) =>
                        s.actualizarPremio(n.id, p.id, {
                          ganadorId: e.target.value || undefined,
                          entregado: e.target.value ? p.entregado : undefined,
                        })
                      }
                    >
                      <option value="">Sin asignar</option>
                      {n.miembros.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </SelectField>
                    {p.ganadorId && n.miembros.some((m) => m.id === p.ganadorId) && (
                      <>
                        <Switch
                          label="Ya se le entregó en efectivo"
                          description="Si está activado, no se suma de nuevo a su pago al liquidar."
                          checked={p.entregado ?? false}
                          disabled={bloqueada}
                          onChange={(v) => s.actualizarPremio(n.id, p.id, { entregado: v })}
                        />
                        <p className="text-sm">
                          {p.entregado ? (
                            <Badge tone="neutral">Entregado</Badge>
                          ) : (
                            <Badge tone="warn">Por entregar al liquidar</Badge>
                          )}
                        </p>
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
            {n.premios.length === 0 && (
              <li className="rounded-xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">
                Sin premios registrados.
              </li>
            )}
          </ul>
          {!bloqueada && (
            <form onSubmit={addPremio} className="mt-4 grid gap-3 border-t border-line pt-4">
              <TextField
                label="Descripción"
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Ej. Premio de agosto"
                autoComplete="off"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Fecha"
                  type="date"
                  value={pFecha}
                  onChange={(e) => setPFecha(e.target.value)}
                />
                <MoneyField label="Valor" value={pValor} onValueChange={setPValor} />
              </div>
              {n.miembros.length > 0 && (
                <SelectField
                  label="Ganador (opcional)"
                  value={pGanador}
                  onChange={(e) => setPGanador(e.target.value)}
                  hint="Quien ganó el premio; su valor se le entrega al liquidar."
                >
                  <option value="">Sin asignar</option>
                  {n.miembros.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </SelectField>
              )}
              <Button
                type="submit"
                icon={<Plus size={18} aria-hidden />}
                className="justify-self-start"
              >
                Agregar premio
              </Button>
            </form>
          )}
        </section>

        <section className="card p-5" aria-labelledby="h-ajustes">
          <h2 id="h-ajustes" className="flex items-center gap-2 text-lg font-semibold">
            <Scale size={20} className="text-brand-700" aria-hidden /> Ajustes manuales por socio
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-muted">
            Descuentos o bonificaciones puntuales que se muestran en el recibo del socio.
          </p>
          <ul className="grid gap-2">
            {n.ajustes.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3.5 py-2.5"
              >
                <span>
                  <span className="block font-medium">{a.concepto}</span>
                  <span className="text-sm text-ink-muted">
                    {n.miembros.find((m) => m.id === a.miembroId)?.nombre ?? 'Socio eliminado'}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <Badge tone={a.tipo === 'descuento' ? 'danger' : 'ok'}>
                    {a.tipo === 'descuento' ? 'Descuento' : 'Bonificación'}
                  </Badge>
                  <strong>{formatCOP(a.valor)}</strong>
                  {!bloqueada && (
                    <IconButton
                      label={`Eliminar ajuste ${a.concepto}`}
                      onClick={() => s.eliminarAjuste(n.id, a.id)}
                      className="text-danger-600"
                    >
                      <Trash2 size={18} aria-hidden />
                    </IconButton>
                  )}
                </span>
              </li>
            ))}
            {n.ajustes.length === 0 && (
              <li className="rounded-xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">
                Sin ajustes.
              </li>
            )}
          </ul>
          {!bloqueada && n.miembros.length > 0 && (
            <form onSubmit={addAjuste} className="mt-4 grid gap-3 border-t border-line pt-4">
              <SelectField
                label="Socio"
                value={aMiembro}
                onChange={(e) => setAMiembro(e.target.value)}
              >
                {n.miembros.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </SelectField>
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField
                  label="Tipo"
                  value={aTipo}
                  onChange={(e) => setATipo(e.target.value as 'descuento' | 'bonificacion')}
                >
                  <option value="descuento">Descuento (resta)</option>
                  <option value="bonificacion">Bonificación (suma)</option>
                </SelectField>
                <MoneyField label="Valor" value={aValor} onValueChange={setAValor} />
              </div>
              <TextField
                label="Concepto"
                value={aConcepto}
                onChange={(e) => setAConcepto(e.target.value)}
                placeholder="Ej. Crédito pendiente"
                autoComplete="off"
              />
              <Button
                type="submit"
                icon={<Plus size={18} aria-hidden />}
                className="justify-self-start"
              >
                Agregar ajuste
              </Button>
            </form>
          )}
        </section>
      </div>

      {edicion && (
        <RifaDialog
          key={edicion.rifa?.id ?? 'nueva'}
          n={n}
          rifa={edicion.rifa}
          onClose={() => setEdicion(null)}
        />
      )}
      {ventas && (
        <VentasDialog key={ventas.id} n={n} rifa={ventas} onClose={() => setVentas(null)} />
      )}
      <ConfirmDialog
        open={borrar !== null}
        onCancel={() => setBorrar(null)}
        onConfirm={() => {
          if (borrar) {
            s.eliminarRifa(n.id, borrar.id)
            notify(`Rifa "${borrar.nombre}" eliminada.`)
          }
          setBorrar(null)
        }}
        title="¿Eliminar esta rifa?"
        confirmLabel="Sí, eliminar rifa"
        description={
          borrar && (
            <>
              Se eliminará <strong>{borrar.nombre}</strong> ({mesDe(n, borrar.periodo)}).{' '}
              {borrar.boletasVendidas !== undefined ? (
                <>
                  Ya tiene <strong>{formatNumero(borrar.boletasVendidas)} boletas vendidas</strong>{' '}
                  registradas y su rendimiento dejará de repartirse entre los socios.{' '}
                </>
              ) : null}
              No se puede deshacer.
            </>
          )
        }
      />
    </div>
  )
}
