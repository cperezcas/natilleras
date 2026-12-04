import { useState, type FormEvent } from 'react'
import { Gift, Plus, Scale, Trash2 } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { formatFechaCorta, todayIso } from '@/domain/dates'
import { formatCOP } from '@/domain/money'
import { Button, IconButton } from '@/ui/Button'
import { MoneyField, SelectField, TextField } from '@/ui/Field'
import { Badge, Callout, PageHeader } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { useNatilleraActual } from '../layout/useNatilleraActual'

export function AjustesPage() {
  const { natillera: n, bloqueada } = useNatilleraActual()
  const s = useNatilleraStore()
  const notify = useToast()

  const [pFecha, setPFecha] = useState(todayIso())
  const [pDesc, setPDesc] = useState('')
  const [pValor, setPValor] = useState(0)

  const [aMiembro, setAMiembro] = useState(n.miembros[0]?.id ?? '')
  const [aTipo, setATipo] = useState<'descuento' | 'bonificacion'>('descuento')
  const [aConcepto, setAConcepto] = useState('')
  const [aValor, setAValor] = useState(0)

  const addPremio = (e: FormEvent) => {
    e.preventDefault()
    if (pDesc.trim() === '' || pValor <= 0)
      return notify('Describe el premio e indica su valor.', 'error')
    s.agregarPremio(n.id, { fecha: pFecha, descripcion: pDesc.trim(), valor: pValor })
    setPDesc('')
    setPValor(0)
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

  const totalPremios = n.premios.reduce((t, p) => t + p.valor, 0)

  return (
    <div className="fade-in">
      <PageHeader
        title="Premios y ajustes"
        subtitle="Lo que no es un aporte ni un préstamo pero cambia la liquidación."
      />
      {bloqueada && (
        <div className="mb-4">
          <Callout tone="warn">La natillera está liquidada: solo consulta.</Callout>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="h-premios">
          <h2 id="h-premios" className="flex items-center gap-2 text-lg font-semibold">
            <Gift size={20} className="text-gold-500" aria-hidden /> Premios de rifas entregados
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-muted">
            Se restan del fondo de rifas antes de repartirlo entre los socios. Total:{' '}
            <strong>{formatCOP(totalPremios)}</strong>.
          </p>
          <ul className="grid gap-2">
            {n.premios.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3.5 py-2.5"
              >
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
                placeholder="Ej. Rifa de agosto"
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
    </div>
  )
}
