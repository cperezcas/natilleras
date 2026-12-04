import { useEffect } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { ToastProvider } from '@/ui/Toast'
import { AppShell } from '@/features/layout/AppShell'
import { NatilleraLayout } from '@/features/layout/NatilleraLayout'
import { NatillerasPage } from '@/features/natilleras/NatillerasPage'
import { ResumenPage } from '@/features/resumen/ResumenPage'
import { MiembrosPage } from '@/features/miembros/MiembrosPage'
import { AportesPage } from '@/features/aportes/AportesPage'
import { PrestamosPage } from '@/features/prestamos/PrestamosPage'
import { RifasPage } from '@/features/rifas/RifasPage'
import { LiquidacionPage } from '@/features/liquidacion/LiquidacionPage'
import { ConfiguracionPage } from '@/features/configuracion/ConfiguracionPage'
import { NoEncontrada } from '@/features/layout/NoEncontrada'
import { UnirsePage } from '@/features/compartir/UnirsePage'
import { iniciarSincronizacion } from '@/data/compartir/sincronizar'

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <NatillerasPage /> },
      { path: 'c/:compartidaId', element: <UnirsePage /> },
      {
        path: 'n/:natilleraId',
        element: <NatilleraLayout />,
        children: [
          { index: true, element: <ResumenPage /> },
          { path: 'miembros', element: <MiembrosPage /> },
          { path: 'aportes', element: <AportesPage /> },
          { path: 'prestamos', element: <PrestamosPage /> },
          { path: 'rifas', element: <RifasPage /> },
          // Ruta anterior ("Premios y ajustes"): se conserva para enlaces guardados.
          { path: 'ajustes', element: <Navigate to="../rifas" replace relative="path" /> },
          { path: 'liquidacion', element: <LiquidacionPage /> },
          { path: 'configuracion', element: <ConfiguracionPage /> },
        ],
      },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
])

export function App() {
  // Mantiene al día las natilleras compartidas (sube mis cambios y baja los de los demás).
  useEffect(() => iniciarSincronizacion(), [])
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  )
}
