import { useState } from 'react'
import { Check, Copy, Eye, Link2, MessageCircle, Pencil, RefreshCw, Share2 } from 'lucide-react'
import { compartirNatillera, dejarDeCompartir, sincronizar } from '@/data/compartir/sincronizar'
import { huella } from '@/data/compartir/fusionar'
import { useCompartida, useCompartidas, useEstadoSync } from '@/data/compartir/estado'
import type { Natillera } from '@/domain/types'
import { Button } from '@/ui/Button'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
import { Badge, Callout } from '@/ui/misc'
import { useToast } from '@/ui/Toast'

export const enlaceDe = (compartidaId: string, clave: string) =>
  `${window.location.origin}/c/${compartidaId}#${clave}`

function FilaEnlace({
  icono,
  titulo,
  descripcion,
  enlace,
  mensaje,
}: {
  icono: React.ReactNode
  titulo: string
  descripcion: string
  enlace: string
  mensaje: string
}) {
  const notify = useToast()
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      notify('No se pudo copiar. Selecciona el enlace y cópialo manualmente.', 'error')
    }
  }

  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-brand-700" aria-hidden>
          {icono}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{titulo}</p>
          <p className="text-sm text-ink-muted">{descripcion}</p>
          <input
            readOnly
            value={enlace}
            aria-label={`Enlace: ${titulo}`}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 block min-h-11 w-full rounded-xl border border-line-strong bg-sunken px-3 text-sm text-ink-soft"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={copiado ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              onClick={copiar}
            >
              {copiado ? 'Copiado' : 'Copiar enlace'}
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${mensaje}\n${enlace}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm font-semibold text-ink hover:bg-sunken"
            >
              <MessageCircle size={16} aria-hidden /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CompartirDialog({
  natillera,
  open,
  onClose,
}: {
  natillera: Natillera
  open: boolean
  onClose: () => void
}) {
  const c = useCompartida(natillera.id)
  const ultima = useCompartidas((s) => s.ultima[natillera.id])
  const [trabajando, setTrabajando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState<string>()
  const notify = useToast()

  const compartir = async () => {
    setTrabajando(true)
    setError(undefined)
    const r = await compartirNatillera(natillera.id)
    setTrabajando(false)
    if (!r.ok) setError(r.mensaje)
    else notify('Natillera compartida. Copia el enlace y envíalo.')
  }

  const detener = async () => {
    setConfirmar(false)
    setTrabajando(true)
    const r = await dejarDeCompartir(natillera.id)
    setTrabajando(false)
    if (!r.ok) setError(r.mensaje)
    else
      notify(c?.rol === 'editar' ? 'Se dejó de compartir.' : 'Te desvinculaste de esta natillera.')
  }

  const soyEditor = c?.rol === 'editar'
  const mensaje = `Te comparto la natillera «${natillera.nombre}»:`

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="Compartir natillera"
        description="Otras personas la ven y registran datos desde su propio dispositivo."
        footer={
          <>
            {c && (
              <Button
                variant="ghost"
                className="mr-auto text-danger-700"
                disabled={trabajando}
                onClick={() => setConfirmar(true)}
              >
                {soyEditor ? 'Dejar de compartir' : 'Desvincular'}
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        }
      >
        {!c ? (
          <div className="grid gap-4">
            <p className="text-[0.95rem] text-ink-soft">
              Se guardará una copia en la nube y obtendrás dos enlaces: uno para que otros{' '}
              <strong>solo vean</strong> y otro para que <strong>vean y registren</strong> aportes,
              préstamos y demás. Los cambios de todos se sincronizan solos.
            </p>
            <Callout tone="warn" title="Quien tenga el enlace tendrá acceso">
              No hay usuarios ni contraseñas: la clave va dentro del enlace. Envíalo solo a las
              personas de confianza; la natillera incluye nombres, documentos y teléfonos.
            </Callout>
            {error && (
              <Callout tone="danger">{error} Verifica tu conexión e intenta de nuevo.</Callout>
            )}
            <div>
              <Button
                icon={<Share2 size={18} aria-hidden />}
                disabled={trabajando}
                onClick={compartir}
              >
                {trabajando ? 'Compartiendo…' : 'Compartir esta natillera'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <EstadoSync id={natillera.id} />
              <Badge tone={soyEditor ? 'ok' : 'neutral'}>
                {soyEditor ? 'Puedes editar' : 'Solo lectura'}
              </Badge>
            </div>
            {c.cerrada && (
              <Callout tone="warn">
                Quien la compartía dejó de hacerlo. Conservas tu copia, pero ya no se actualiza.
              </Callout>
            )}
            {error && <Callout tone="danger">{error}</Callout>}
            <div className="rounded-xl bg-sunken p-3 text-sm text-ink-soft">
              <p className="font-semibold text-ink">¿Ven lo mismo?</p>
              <p className="mt-0.5">
                Código de datos:{' '}
                <strong className="font-mono text-base text-ink">{huella(natillera)}</strong>. Si
                los dos ven el mismo código, tienen exactamente los mismos datos.
              </p>
              <p className="mt-0.5 text-ink-muted">
                Versión de la app: {__BUILD_ID__}
                {ultima
                  ? ` · Última sincronización: ${new Date(ultima).toLocaleTimeString('es-CO')}`
                  : ''}
              </p>
              {!c.cerrada && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  icon={<RefreshCw size={16} aria-hidden />}
                  onClick={() => void sincronizar(natillera.id)}
                >
                  Sincronizar ahora
                </Button>
              )}
            </div>
            {!c.cerrada && soyEditor && (
              <>
                <FilaEnlace
                  icono={<Pencil size={20} />}
                  titulo="Ver y registrar datos"
                  descripcion="Quien lo abra puede agregar y modificar aportes, préstamos, rifas y socios."
                  enlace={enlaceDe(c.compartidaId, c.clave)}
                  mensaje={`${mensaje} (puedes registrar datos)`}
                />
                {c.claveVer && (
                  <FilaEnlace
                    icono={<Eye size={20} />}
                    titulo="Solo ver"
                    descripcion="Quien lo abra solo puede consultar; no puede cambiar nada."
                    enlace={enlaceDe(c.compartidaId, c.claveVer)}
                    mensaje={`${mensaje} (solo consulta)`}
                  />
                )}
              </>
            )}
            {!c.cerrada && !soyEditor && (
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <Link2 size={16} aria-hidden /> Estás viendo una natillera compartida contigo. Se
                actualiza sola cuando hay cambios.
              </p>
            )}
          </div>
        )}
      </Dialog>
      <ConfirmDialog
        open={confirmar}
        onCancel={() => setConfirmar(false)}
        onConfirm={detener}
        title={soyEditor ? '¿Dejar de compartir?' : '¿Desvincular esta natillera?'}
        confirmLabel={soyEditor ? 'Sí, dejar de compartir' : 'Sí, desvincular'}
        description={
          soyEditor
            ? 'Los enlaces dejarán de funcionar y se borra la copia de la nube. Las demás personas conservan lo que ya tenían en su dispositivo, pero no se seguirá actualizando. Tu copia local no se borra.'
            : 'Tu copia se queda en este dispositivo, pero ya no se actualizará con los cambios de los demás ni enviará los tuyos.'
        }
      />
    </>
  )
}

/** Indicador del estado de sincronización (para el diálogo y la barra lateral). */
export function EstadoSync({ id }: { id: string }) {
  const estado = useEstadoSync(id)
  if (estado === 'guardando') return <Badge tone="info">Guardando…</Badge>
  if (estado === 'sin-conexion') return <Badge tone="warn">Sin conexión · reintentando</Badge>
  if (estado === 'cerrada') return <Badge tone="warn">Ya no se comparte</Badge>
  return <Badge tone="ok">Sincronizada</Badge>
}
