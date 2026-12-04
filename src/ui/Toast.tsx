import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'

type Tono = 'ok' | 'error'
interface Toast {
  id: number
  texto: string
  tono: Tono
}
const Ctx = createContext<(texto: string, tono?: Tono) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const notify = useCallback((texto: string, tono: Tono = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, texto, tono }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])
  const value = useMemo(() => notify, [notify])
  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-3 lg:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="fade-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-pop"
          >
            {t.tono === 'ok' ? (
              <CheckCircle2 size={18} className="shrink-0 text-brand-200" aria-hidden />
            ) : (
              <TriangleAlert size={18} className="shrink-0 text-gold-300" aria-hidden />
            )}
            {t.texto}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
