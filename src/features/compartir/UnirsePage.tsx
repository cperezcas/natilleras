import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import { Link2Off, LoaderCircle } from 'lucide-react'
import { unirseANatillera } from '@/data/compartir/sincronizar'
import { LinkButton } from '@/ui/Button'
import { EmptyState } from '@/ui/misc'

/** Abre un enlace compartido `/c/<id>#<clave>`: descarga la natillera y entra a ella. */
export function UnirsePage() {
  const { compartidaId = '' } = useParams()
  const clave = useLocation().hash.replace(/^#/, '')
  const [estado, setEstado] = useState<
    { tipo: 'cargando' } | { tipo: 'listo'; id: string } | { tipo: 'error'; mensaje: string }
  >(
    clave
      ? { tipo: 'cargando' }
      : { tipo: 'error', mensaje: 'Al enlace le falta la clave. Pide que te lo envíen de nuevo.' },
  )
  const iniciado = useRef(false)

  useEffect(() => {
    if (!clave || iniciado.current) return
    iniciado.current = true
    void unirseANatillera(compartidaId, clave).then((r) =>
      setEstado(
        r.ok ? { tipo: 'listo', id: r.natilleraId } : { tipo: 'error', mensaje: r.mensaje },
      ),
    )
  }, [compartidaId, clave])

  if (estado.tipo === 'listo') return <Navigate to={`/n/${estado.id}`} replace />

  return (
    <main id="contenido" className="mx-auto grid min-h-dvh max-w-xl place-items-center px-4">
      {estado.tipo === 'cargando' ? (
        <div role="status" className="flex flex-col items-center gap-3 text-ink-muted">
          <LoaderCircle className="animate-spin" size={32} aria-hidden />
          <p>Abriendo la natillera compartida…</p>
        </div>
      ) : (
        <EmptyState
          icon={<Link2Off size={28} />}
          title="No se pudo abrir el enlace"
          description={estado.mensaje}
          action={<LinkButton to="/">Ir al inicio</LinkButton>}
        />
      )}
    </main>
  )
}
