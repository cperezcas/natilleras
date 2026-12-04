import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  CircleCheck,
  HandCoins,
  PiggyBank,
  Receipt,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react'
import { resumirNatillera } from '@/domain/resumen'
import { etiquetaPeriodo } from '@/domain/dates'
import { formatCOP, formatPorcentaje } from '@/domain/money'
import { LinkButton } from '@/ui/Button'
import { Callout, PageHeader, Stat } from '@/ui/misc'
import { useNatilleraActual } from '../layout/useNatilleraActual'

export function ResumenPage() {
  const { natillera: n, liquidada: bloqueada } = useNatilleraActual()
  const r = resumirNatillera(n)
  const base = `/n/${n.id}`
  const maxPeriodo = Math.max(1, ...r.porPeriodo.map((p) => Math.max(p.esperado, p.recaudado)))

  const pasos = [
    { ok: n.miembros.length > 0, texto: 'Agrega a los socios', to: `${base}/miembros` },
    { ok: r.totalAportado > 0, texto: 'Registra los aportes de cada mes', to: `${base}/aportes` },
    {
      ok: n.prestamos.length > 0,
      texto: 'Registra préstamos y pagos de intereses (si hubo)',
      to: `${base}/prestamos`,
    },
    {
      ok: bloqueada,
      texto: 'Liquida la natillera y comparte los recibos',
      to: `${base}/liquidacion`,
    },
  ]

  return (
    <div className="fade-in">
      <PageHeader
        title={n.nombre}
        subtitle={`Ciclo ${n.anio} · ${r.socios} socios · ${n.config.periodos} meses`}
        actions={
          <LinkButton
            to={`${base}/liquidacion`}
            variant="primary"
            icon={<Receipt size={18} aria-hidden />}
          >
            {bloqueada ? 'Ver liquidación' : 'Liquidar natillera'}
          </LinkButton>
        }
      />

      {bloqueada && (
        <div className="mb-6">
          <Callout tone="warn" title="Esta natillera está liquidada">
            Los datos están congelados para que los recibos no cambien. Puedes reabrirla desde la
            pantalla de Liquidación si necesitas corregir algo.
          </Callout>
        </div>
      )}

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          tone="brand"
          label="Total aportado"
          value={formatCOP(r.totalAportado)}
          hint={`${formatPorcentaje(r.porcentajeRecaudo, 0)} de lo esperado`}
          icon={<PiggyBank size={20} />}
        />
        <Stat
          label="Capital prestado vigente"
          value={formatCOP(r.saldoCapital)}
          hint={`${r.prestamosActivos} préstamos activos`}
          icon={<HandCoins size={20} className="text-brand-700" />}
        />
        <Stat
          label="Intereses causados"
          value={formatCOP(r.interesesCausados)}
          hint={`${formatCOP(r.interesesPendientes)} por cobrar`}
          icon={<Sparkles size={20} className="text-gold-500" />}
        />
        <Stat
          label="Rifas recaudadas"
          value={formatCOP(r.rifasRecaudadas)}
          hint={`Premios entregados: ${formatCOP(r.premiosEntregados)}`}
          icon={<Ticket size={20} className="text-brand-700" />}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card p-5" aria-labelledby="h-recaudo">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="h-recaudo" className="text-lg font-semibold">
              Recaudo por mes
            </h2>
            <Link
              to={`${base}/aportes`}
              className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
            >
              Ir a aportes
            </Link>
          </div>
          {r.socios === 0 ? (
            <p className="py-8 text-center text-ink-muted">Agrega socios para ver el recaudo.</p>
          ) : (
            <ol className="grid gap-2.5">
              {r.porPeriodo.map((p) => (
                <li
                  key={p.periodo}
                  className="grid grid-cols-[3.2rem_1fr_auto] items-center gap-3 text-sm"
                >
                  <span className="font-medium text-ink-soft">
                    {etiquetaPeriodo(p.periodo, n.config.mesInicio, n.anio)}
                  </span>
                  <div
                    className="h-3.5 overflow-hidden rounded-full bg-sunken"
                    role="img"
                    aria-label={`${etiquetaPeriodo(p.periodo, n.config.mesInicio, n.anio)}: ${formatCOP(p.recaudado)} de ${formatCOP(p.esperado)} esperados`}
                  >
                    <div
                      className="h-full rounded-full bg-brand-700 transition-[width] duration-500"
                      style={{ width: `${(p.recaudado / maxPeriodo) * 100}%` }}
                    />
                  </div>
                  <span className="num w-28 font-medium">{formatCOP(p.recaudado)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card p-5" aria-labelledby="h-pasos">
          <h2 id="h-pasos" className="mb-3 text-lg font-semibold">
            Ruta de la natillera
          </h2>
          <ol className="grid gap-1">
            {pasos.map((p, i) => (
              <li key={p.texto}>
                <Link
                  to={p.to}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-sunken"
                >
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${p.ok ? 'bg-brand-700 text-white' : 'bg-sunken text-ink-soft'}`}
                    aria-hidden
                  >
                    {p.ok ? <CircleCheck size={16} /> : i + 1}
                  </span>
                  <span
                    className={`text-[0.95rem] ${p.ok ? 'text-ink-muted line-through' : 'font-medium'}`}
                  >
                    {p.texto}
                  </span>
                  <span className="sr-only">{p.ok ? '(completado)' : '(pendiente)'}</span>
                </Link>
              </li>
            ))}
          </ol>
          <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-muted">
                <Users size={16} aria-hidden /> Socios
              </dt>
              <dd className="font-semibold">{r.socios}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-muted">
                <CalendarCheck size={16} aria-hidden /> Multas generadas
              </dt>
              <dd className="font-semibold">{formatCOP(r.multasGeneradas)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Efectivo estimado en caja</dt>
              <dd className="font-semibold">{formatCOP(r.efectivoEstimado)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
