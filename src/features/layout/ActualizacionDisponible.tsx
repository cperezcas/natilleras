import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { sincronizarTodasYEsperar } from '@/data/compartir/sincronizar'
import { Button } from '@/ui/Button'

const CADA_MS = 60_000

/**
 * Avisa cuando se publicó una versión nueva de la app. Una pestaña abierta durante días sigue con
 * el código viejo, y con natilleras compartidas eso hace que dos personas vean cosas distintas.
 */
export function ActualizacionDisponible() {
  const [hayNueva, setHayNueva] = useState(false)
  const [recargando, setRecargando] = useState(false)

  useEffect(() => {
    let activo = true
    const revisar = async () => {
      try {
        const r = await fetch('/version.json', { cache: 'no-store' })
        if (!r.ok) return
        const { id } = (await r.json()) as { id?: string }
        if (activo && id && id !== __BUILD_ID__) setHayNueva(true)
      } catch {
        /* sin conexión o sin version.json (desarrollo): se ignora */
      }
    }
    void revisar()
    const t = setInterval(revisar, CADA_MS)
    const alVolver = () => document.visibilityState === 'visible' && void revisar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      activo = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [])

  if (!hayNueva) return null

  const actualizar = async () => {
    setRecargando(true)
    // Primero se suben los cambios pendientes para no perder nada al recargar.
    await sincronizarTodasYEsperar().catch(() => undefined)
    window.location.reload()
  }

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[80] flex flex-wrap items-center justify-center gap-3 bg-gold-100 px-4 py-2 text-sm font-medium text-ink shadow-pop"
    >
      <span>
        Hay una versión nueva de la aplicación. Actualiza para ver todo igual que los demás.
      </span>
      <Button
        size="sm"
        icon={<RefreshCw size={16} aria-hidden />}
        disabled={recargando}
        onClick={actualizar}
      >
        {recargando ? 'Actualizando…' : 'Actualizar ahora'}
      </Button>
    </div>
  )
}
