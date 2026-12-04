import { Link, Outlet } from 'react-router-dom'
import { Coins } from 'lucide-react'
import { ActualizacionDisponible } from './ActualizacionDisponible'

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Saltar al contenido
      </a>
      <ActualizacionDisponible />
      <Outlet />
    </div>
  )
}

export function Marca({ claro = false }: { claro?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-lg" aria-label="Natillera — inicio">
      <span className="flex size-9 items-center justify-center rounded-xl bg-gold-500 text-brand-900">
        <Coins size={20} aria-hidden />
      </span>
      <span className={`text-lg font-bold tracking-tight ${claro ? 'text-white' : 'text-ink'}`}>
        Natillera
      </span>
    </Link>
  )
}
