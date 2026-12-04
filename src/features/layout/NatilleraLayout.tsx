import { useState } from 'react'
import { NavLink, Outlet, useParams } from 'react-router-dom'
import {
  Banknote,
  CalendarCheck,
  HandCoins,
  LayoutDashboard,
  Lock,
  Receipt,
  Settings,
  Share2,
  Ticket,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useNatillera } from '@/data/store'
import { useCompartida } from '@/data/compartir/estado'
import { Badge, Callout } from '@/ui/misc'
import { CompartirDialog, EstadoSync } from '../compartir/CompartirDialog'
import { cx } from '@/ui/cx'
import { Marca } from './AppShell'
import { NoEncontrada } from './NoEncontrada'
import type { ContextoNatillera } from './useNatilleraActual'

interface Item {
  to: string
  label: string
  corto?: string
  icon: ReactNode
  end?: boolean
  /** Aparece en la barra inferior móvil (máx. 5). */
  movil?: boolean
}

const ITEMS: Item[] = [
  { to: '', label: 'Resumen', icon: <LayoutDashboard size={20} />, end: true, movil: true },
  { to: 'miembros', label: 'Miembros', icon: <Users size={20} />, movil: true },
  { to: 'aportes', label: 'Aportes', icon: <CalendarCheck size={20} />, movil: true },
  { to: 'prestamos', label: 'Préstamos', icon: <HandCoins size={20} />, movil: true },
  { to: 'rifas', label: 'Rifas y premios', corto: 'Rifas', icon: <Ticket size={20} /> },
  { to: 'liquidacion', label: 'Liquidar', icon: <Receipt size={20} />, movil: true },
  { to: 'configuracion', label: 'Configuración', corto: 'Config.', icon: <Settings size={20} /> },
]

export function NatilleraLayout() {
  const { natilleraId } = useParams()
  const natillera = useNatillera(natilleraId)
  const compartida = useCompartida(natilleraId)
  const [compartirAbierto, setCompartirAbierto] = useState(false)
  if (!natillera) return <NoEncontrada />

  const base = `/n/${natillera.id}`
  const liquidada = natillera.estado === 'liquidada'
  const soloLectura = compartida?.rol === 'ver'
  const contexto: ContextoNatillera = {
    natillera,
    liquidada,
    soloLectura,
    bloqueada: liquidada || soloLectura,
  }

  return (
    <div className="lg:grid lg:grid-cols-[17rem_1fr]">
      {/* Barra lateral (escritorio) */}
      <aside className="hidden lg:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-6 bg-brand-900 p-5 text-white">
          <Marca claro />
          <div>
            <p className="text-xs font-semibold tracking-wide text-brand-200 uppercase">
              Natillera
            </p>
            <p className="mt-1 text-lg leading-snug font-semibold">{natillera.nombre}</p>
            <div className="mt-2">
              {liquidada ? (
                <Badge tone="warn">
                  <Lock size={12} aria-hidden /> Liquidada
                </Badge>
              ) : (
                <Badge tone="ok">Abierta · {natillera.anio}</Badge>
              )}
            </div>
          </div>
          <nav aria-label="Secciones de la natillera" className="flex flex-col gap-1">
            {ITEMS.map((it) => (
              <NavLink
                key={it.label}
                to={`${base}/${it.to}`}
                end={it.end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-medium transition-colors',
                    isActive ? 'bg-white/15 text-white' : 'text-brand-100 hover:bg-white/10',
                  )
                }
              >
                {it.icon}
                {it.label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setCompartirAbierto(true)}
            className="mt-auto flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-medium text-brand-100 hover:bg-white/10"
          >
            <Share2 size={20} aria-hidden />
            <span className="flex flex-col items-start gap-1">
              Compartir
              {compartida && <EstadoSync id={natillera.id} />}
            </span>
          </button>
          <NavLink
            to="/"
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-brand-200 hover:bg-white/10"
          >
            <Banknote size={18} aria-hidden /> Todas mis natilleras
          </NavLink>
        </div>
      </aside>

      {/* Cabecera (móvil) */}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Marca />
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold">{natillera.nombre}</p>
            {liquidada && <Badge tone="warn">Liquidada</Badge>}
            <button
              type="button"
              aria-label="Compartir natillera"
              onClick={() => setCompartirAbierto(true)}
              className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-sunken"
            >
              <Share2 size={20} aria-hidden />
            </button>
            <NavLink
              to={`${base}/rifas`}
              aria-label="Rifas y premios"
              className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-sunken"
            >
              <Ticket size={20} aria-hidden />
            </NavLink>
            <NavLink
              to={`${base}/configuracion`}
              aria-label="Configuración"
              className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-sunken"
            >
              <Settings size={20} aria-hidden />
            </NavLink>
          </div>
        </header>

        <main
          id="contenido"
          className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12"
        >
          {soloLectura && (
            <div className="mb-5">
              <Callout tone="info" title="Solo lectura">
                Abriste esta natillera con un enlace de consulta: puedes verla, pero no cambiarla.
                Se actualiza sola cuando hay cambios.
              </Callout>
            </div>
          )}
          <Outlet context={contexto} />
        </main>
        <CompartirDialog
          natillera={natillera}
          open={compartirAbierto}
          onClose={() => setCompartirAbierto(false)}
        />

        {/* Navegación inferior (móvil, 5 destinos) */}
        <nav
          aria-label="Secciones de la natillera"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {ITEMS.filter((i) => i.movil).map((it) => (
            <NavLink
              key={it.label}
              to={`${base}/${it.to}`}
              end={it.end}
              className={({ isActive }) =>
                cx(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.72rem] font-semibold transition-colors',
                  isActive ? 'text-brand-700' : 'text-ink-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cx(
                      'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-brand-100',
                    )}
                  >
                    {it.icon}
                  </span>
                  {it.corto ?? it.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
