import { useMemo, useState } from 'react'
import {
  Download,
  Eye,
  FileDown,
  LockOpen,
  Receipt,
  Share2,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { formatFechaLarga } from '@/domain/dates'
import { desgloseCaja, liquidar } from '@/domain/liquidacion'
import { formatCOP, formatPorcentaje } from '@/domain/money'
import type { LiquidacionSocio, Natillera } from '@/domain/types'
import { Button, IconButton } from '@/ui/Button'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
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
import { ListadoPdfDialog } from './ListadoPdfDialog'
import { useNatilleraActual } from '../layout/useNatilleraActual'

const cargarPdf = () => import('@/pdf/recibo')

function DetalleSocio({
  socio,
  n,
  onClose,
}: {
  socio: LiquidacionSocio
  n: Natillera
  onClose: () => void
}) {
  const liq = n.liquidacion
  const filas: Array<[string, string, number, boolean?]> = [
    ['Aportes', `${formatCOP(socio.cuota)} × ${socio.mesesPagados} meses`, socio.totalAportado],
    ['Rifas no pagadas', 'Se descuentan del aporte', -socio.deduccionRifas],
    ['Multas no pagadas', 'Se descuentan del aporte', -socio.deduccionMultas],
    ['Aportes a liquidar', '', socio.aporteALiquidar, true],
    ['Rendimiento por multas', '', socio.rendimientoMultas],
    ['Rendimiento por rifas', '', socio.rendimientoRifas],
    [
      'Rendimiento por intereses',
      liq ? `Aportes × ${formatPorcentaje(liq.totales.factorIntereses, 4)}` : '',
      socio.rendimientoIntereses,
    ],
    ['Subtotal a favor', '', socio.subtotal, true],
    ['Bonificaciones', '', socio.ajustesBonificacion],
    [
      'Premio de rifa por entregar',
      (socio.premiosDetalle ?? []).map((p) => p.descripcion).join(', '),
      socio.premiosGanados ?? 0,
    ],
    ['Deuda de préstamos', 'Capital e intereses pendientes', -socio.deudaPrestamos],
    [
      'Descuento',
      socio.ajustes
        .filter((x) => x.tipo === 'descuento')
        .map((x) => x.concepto)
        .join(', '),
      -socio.ajustesDescuento,
    ],
    ['Gravamen 4 x mil', '', -socio.gmf],
    ['Cuota de manejo', '', -socio.cuotaManejo],
  ]
  return (
    <Dialog
      open
      onClose={onClose}
      title={socio.nombre}
      description={`Detalle de liquidación · ${n.nombre}`}
      footer={<Button onClick={onClose}>Cerrar</Button>}
    >
      <dl className="divide-y divide-line">
        {filas
          .filter(([, , v, strong]) => strong || v !== 0)
          .map(([k, d, v, strong]) => (
            <div
              key={k}
              className={`flex items-baseline justify-between gap-4 py-2 ${strong ? 'font-bold' : ''}`}
            >
              <dt>
                {k}
                {d && <span className="block text-sm font-normal text-ink-muted">{d}</span>}
              </dt>
              <dd className={`num ${v < 0 ? 'text-danger-700' : ''}`}>{formatCOP(v)}</dd>
            </div>
          ))}
      </dl>
      <div
        className={`mt-3 flex items-center justify-between rounded-xl px-4 py-3 text-lg font-bold ${socio.totalAPagar < 0 ? 'bg-danger-50 text-danger-700' : 'bg-gold-100'}`}
      >
        <span>{socio.totalAPagar < 0 ? 'Saldo a cargo del socio' : 'Total a pagar'}</span>
        <span className="num">{formatCOP(socio.totalAPagar)}</span>
      </div>
    </Dialog>
  )
}

export function LiquidacionPage() {
  const { natillera: n, liquidada: bloqueada, soloLectura } = useNatilleraActual()
  const liquidarNatillera = useNatilleraStore((s) => s.liquidarNatillera)
  const reabrir = useNatilleraStore((s) => s.reabrirNatillera)
  const notify = useToast()
  const [confirmar, setConfirmar] = useState(false)
  const [reabrirOpen, setReabrirOpen] = useState(false)
  const [detalle, setDetalle] = useState<LiquidacionSocio | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [listadoOpen, setListadoOpen] = useState(false)

  const liq = useMemo(() => n.liquidacion ?? liquidar(n), [n])
  const t = liq.totales
  // Lo que hay que tener en caja: solo los socios con saldo a favor. Lo que deben los demás es un cobro aparte.
  const caja = desgloseCaja(liq.socios)
  const aPagar = caja.caja
  const porCobrar = caja.porCobrar

  if (n.miembros.length === 0) {
    return (
      <div className="fade-in">
        <PageHeader title="Liquidar natillera" />
        <EmptyState
          icon={<Users size={28} />}
          title="No hay socios para liquidar"
          description="Agrega socios y registra sus aportes antes de liquidar."
          action={<LinkButtonLike to={`/n/${n.id}/miembros`}>Ir a Miembros</LinkButtonLike>}
        />
      </div>
    )
  }

  const ejecutar = async (clave: string, fn: () => Promise<void> | void, ok?: string) => {
    setOcupado(clave)
    try {
      await fn()
      if (ok) notify(ok)
    } catch {
      notify('No se pudo generar el PDF. Intenta de nuevo.', 'error')
    } finally {
      setOcupado(null)
    }
  }

  const descargar = (s: LiquidacionSocio) =>
    ejecutar(
      `d-${s.miembroId}`,
      async () => (await cargarPdf()).descargarRecibo(n, s),
      `Recibo de ${s.nombre} descargado.`,
    )
  const compartir = (s: LiquidacionSocio) =>
    ejecutar(`c-${s.miembroId}`, async () => {
      const pdf = await cargarPdf()
      const ok = await pdf.compartirRecibo(n, s)
      if (!ok) {
        pdf.descargarRecibo(n, s)
        notify('Tu navegador no permite compartir archivos: se descargó el PDF para que lo envíes.')
      }
    })
  const descargarCarpeta = () =>
    ejecutar(
      'carpeta',
      async () => (await cargarPdf()).descargarRecibosZip(n),
      'Se descargó un ZIP con un recibo por socio. Descomprímelo y tendrás la carpeta.',
    )
  const descargarTodos = () =>
    ejecutar(
      'todos',
      async () => (await cargarPdf()).descargarTodosLosRecibos(n),
      'PDF con todos los recibos descargado.',
    )

  return (
    <div className="fade-in">
      <PageHeader
        title="Liquidar natillera"
        subtitle={
          bloqueada
            ? `Liquidada el ${formatFechaLarga(liq.fecha)}`
            : 'Vista previa en vivo: se recalcula con cada cambio que hagas.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon={<FileDown size={18} aria-hidden />}
              onClick={() => setListadoOpen(true)}
            >
              Descargar PDF
            </Button>
            {bloqueada ? (
              <>
                <Button
                  variant="secondary"
                  icon={<LockOpen size={18} aria-hidden />}
                  disabled={soloLectura}
                  onClick={() => setReabrirOpen(true)}
                >
                  Reabrir
                </Button>
                <Button
                  icon={<FileDown size={18} aria-hidden />}
                  disabled={ocupado === 'todos'}
                  onClick={descargarTodos}
                >
                  Descargar todos (PDF)
                </Button>
                <Button
                  variant="secondary"
                  icon={<FileDown size={18} aria-hidden />}
                  disabled={ocupado === 'carpeta'}
                  onClick={descargarCarpeta}
                >
                  Descargar recibos en carpeta
                </Button>
              </>
            ) : (
              <Button
                variant="gold"
                icon={<Receipt size={18} aria-hidden />}
                disabled={soloLectura}
                onClick={() => setConfirmar(true)}
              >
                Liquidar natillera
              </Button>
            )}
          </>
        }
      />

      {bloqueada && (
        <div className="mb-5">
          <Callout tone="ok" title="Liquidación realizada">
            Cada socio ya tiene su recibo de caja. Descárgalo o compártelo por WhatsApp o correo
            desde la tabla.
          </Callout>
        </div>
      )}

      {liq.advertencias.length > 0 && (
        <div className="mb-5">
          <Callout tone="warn" title="Revisa antes de entregar">
            <ul className="list-disc pl-5">
              {liq.advertencias.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </Callout>
        </div>
      )}

      <section aria-label="Totales de la liquidación" className="grid gap-3 md:grid-cols-2">
        <Stat
          tone="brand"
          label="Debes tener en caja"
          value={formatCOP(aPagar)}
          hint={`Para pagar a ${liq.socios.filter((x) => x.totalAPagar > 0).length} socios con saldo a favor`}
        />
        <Stat
          tone="gold"
          label="Debes cobrar a quienes deben"
          value={formatCOP(porCobrar)}
          hint={
            caja.deudores.length > 0
              ? caja.deudores.map((x) => `${x.nombre} ${formatCOP(x.valor)}`).join(' · ')
              : 'Nadie queda debiendo'
          }
        />
      </section>

      <section
        aria-label="Cómo se calcula lo que debes tener en caja"
        className="mt-3 rounded-2xl border border-line bg-surface p-4 sm:p-5"
      >
        <h2 className="text-base font-bold">Cómo se calcula lo que debes tener en caja</h2>
        <dl className="mt-3 grid gap-1 text-[0.95rem]">
          {(
            [
              ['Aportes de los socios', caja.aportes, ''],
              ['+ Intereses de los préstamos', caja.intereses, ''],
              ['+ Rifas (fondo de boletas, sin el premio)', caja.rifas, ''],
              ['+ Multas', caja.multas, ''],
              ['= Lo que les corresponde antes de descuentos', caja.subtotal, 'total'],
              ...(caja.bonificaciones > 0 ? [['+ Bonificaciones', caja.bonificaciones, '']] : []),
              ...(caja.premios > 0 ? [['+ Premios de rifa por entregar', caja.premios, '']] : []),
              ['− Deudas de préstamos descontadas', -caja.deudas, ''],
              ...(caja.descuentos > 0 ? [['− Descuentos', -caja.descuentos, '']] : []),
              ['− 4x1000 y cuota de manejo', -(caja.gmf + caja.cuotaManejo), ''],
              ...(porCobrar > 0
                ? [
                    ['= Suma de todos los saldos de la tabla', caja.neto, 'total'],
                    [
                      '+ Lo que deben quienes quedan en negativo (no se les paga; se cobra aparte)',
                      porCobrar,
                      '',
                    ],
                  ]
                : []),
              ['= DEBES TENER EN CAJA (suma de los saldos a favor)', aPagar, 'final'],
            ] as Array<[string, number, string]>
          ).map(([texto, valor, tipo]) => (
            <div
              key={texto}
              className={`flex items-baseline justify-between gap-4 ${
                tipo === 'final'
                  ? 'mt-1 rounded-xl bg-brand-50 px-3 py-2 text-lg font-bold text-brand-800'
                  : tipo === 'total'
                    ? 'border-t border-line pt-1 font-semibold'
                    : 'text-ink-soft'
              }`}
            >
              <dt>{texto}</dt>
              <dd className="num shrink-0">{formatCOP(valor)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-6">
        <TableWrap label="Liquidación por socio">
          <table className="w-full min-w-[64rem]">
            <caption className="sr-only">Liquidación de cada socio</caption>
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th scope="col" className={`${th} sticky left-0 z-10 bg-canvas`}>
                  Socio
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Aportes a liquidar
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Multas
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Rifas
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Intereses
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Subtotal
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Deducciones
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Total a pagar
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {liq.socios.map((s) => (
                <tr key={s.miembroId} className="group hover:bg-canvas">
                  <th
                    scope="row"
                    className={`${td} sticky left-0 z-10 bg-surface text-left font-semibold group-hover:bg-canvas`}
                  >
                    {s.nombre}
                  </th>
                  <td className={`${td} num`}>{formatCOP(s.aporteALiquidar)}</td>
                  <td className={`${td} num`}>{formatCOP(s.rendimientoMultas)}</td>
                  <td className={`${td} num`}>{formatCOP(s.rendimientoRifas)}</td>
                  <td className={`${td} num`}>{formatCOP(s.rendimientoIntereses)}</td>
                  <td className={`${td} num`}>{formatCOP(s.subtotal)}</td>
                  <td className={`${td} num text-danger-700`}>{formatCOP(-s.totalDeducciones)}</td>
                  <td
                    className={`${td} num font-bold ${s.totalAPagar < 0 ? 'text-danger-700' : 'text-brand-800'}`}
                  >
                    {s.totalAPagar < 0 && (
                      <TriangleAlert size={14} className="mr-1 inline" aria-label="Saldo a cargo" />
                    )}
                    {formatCOP(s.totalAPagar)}
                  </td>
                  <td className={`${td} text-right`}>
                    <div className="flex items-center justify-end gap-0.5">
                      <IconButton
                        label={`Ver detalle de ${s.nombre}`}
                        onClick={() => setDetalle(s)}
                      >
                        <Eye size={18} aria-hidden />
                      </IconButton>
                      {bloqueada && (
                        <>
                          <IconButton
                            label={`Descargar recibo de ${s.nombre}`}
                            disabled={ocupado === `d-${s.miembroId}`}
                            onClick={() => descargar(s)}
                          >
                            <Download size={18} aria-hidden />
                          </IconButton>
                          <IconButton
                            label={`Compartir recibo de ${s.nombre}`}
                            disabled={ocupado === `c-${s.miembroId}`}
                            onClick={() => compartir(s)}
                          >
                            <Share2 size={18} aria-hidden />
                          </IconButton>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-line-strong bg-canvas">
              <tr className="font-bold">
                <th scope="row" className={`${td} sticky left-0 bg-canvas text-left`}>
                  Totales
                </th>
                <td className={`${td} num`}>
                  {formatCOP(liq.socios.reduce((a, s) => a + s.aporteALiquidar, 0))}
                </td>
                <td className={`${td} num`}>
                  {formatCOP(liq.socios.reduce((a, s) => a + s.rendimientoMultas, 0))}
                </td>
                <td className={`${td} num`}>
                  {formatCOP(liq.socios.reduce((a, s) => a + s.rendimientoRifas, 0))}
                </td>
                <td className={`${td} num`}>
                  {formatCOP(liq.socios.reduce((a, s) => a + s.rendimientoIntereses, 0))}
                </td>
                <td className={`${td} num`}>{formatCOP(t.subtotal)}</td>
                <td className={`${td} num`}>{formatCOP(t.totalDeducciones)}</td>
                <td className={`${td} num text-brand-800`}>{formatCOP(aPagar)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </TableWrap>
      </div>

      <p className="mt-3 text-sm text-ink-muted">
        {Math.abs(t.diferenciaRedondeo) > 0
          ? `Diferencia por redondeo a pesos en el reparto: ${formatCOP(t.diferenciaRedondeo)}. `
          : 'El reparto cuadra al peso. '}
        {bloqueada && <Badge tone="warn">Datos congelados</Badge>}
      </p>

      <ListadoPdfDialog
        natillera={n}
        liq={liq}
        open={listadoOpen}
        onClose={() => setListadoOpen(false)}
      />
      <ConfirmDialog
        open={confirmar}
        onCancel={() => setConfirmar(false)}
        onConfirm={() => {
          setConfirmar(false)
          liquidarNatillera(n.id)
          notify('Natillera liquidada. Ya puedes descargar los recibos.')
        }}
        tone="primary"
        title="¿Liquidar la natillera?"
        confirmLabel="Sí, liquidar"
        description={
          <>
            Se generará un recibo de caja por cada uno de los{' '}
            <strong>{liq.socios.length} socios</strong> por un total de{' '}
            <strong>{formatCOP(aPagar)}</strong>
            {porCobrar > 0 && <> (y {formatCOP(porCobrar)} por cobrar a quienes deben)</>}. Los
            datos quedarán congelados; podrás reabrirla si necesitas corregir algo.
          </>
        }
      />
      <ConfirmDialog
        open={reabrirOpen}
        onCancel={() => setReabrirOpen(false)}
        onConfirm={() => {
          setReabrirOpen(false)
          reabrir(n.id)
          notify('Natillera reabierta.')
        }}
        title="¿Reabrir la natillera?"
        confirmLabel="Sí, reabrir"
        description="Se descartará la liquidación actual y los números de recibo se recalcularán al volver a liquidar."
      />
      {detalle && (
        <DetalleSocio
          socio={detalle}
          n={{ ...n, liquidacion: liq }}
          onClose={() => setDetalle(null)}
        />
      )}
    </div>
  )
}
