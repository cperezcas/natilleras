import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  Download,
  FileUp,
  FlaskConical,
  Lock,
  PiggyBank,
  Plus,
  Share2,
  Users,
} from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { crearBackup, leerBackup } from '@/data/backup'
import { useCompartida } from '@/data/compartir/estado'
import { formatCOP } from '@/domain/money'
import type { Natillera } from '@/domain/types'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { MoneyField, TextField } from '@/ui/Field'
import { Badge, EmptyState } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { Marca } from '../layout/AppShell'

function TarjetaNatillera({ n }: { n: Natillera }) {
  const compartida = useCompartida(n.id)
  const fondo = n.aportes.reduce((s, a) => s + a.monto, 0)
  const capital = n.prestamos.reduce((s, p) => s + p.monto, 0)
  return (
    <li>
      <Link
        to={`/n/${n.id}`}
        className="card group block p-5 transition-shadow duration-150 hover:shadow-pop focus-visible:shadow-pop"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{n.nombre}</h2>
            <p className="text-sm text-ink-muted">Ciclo {n.anio}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {n.estado === 'liquidada' ? (
              <Badge tone="warn">
                <Lock size={12} aria-hidden /> Liquidada
              </Badge>
            ) : (
              <Badge tone="ok">Abierta</Badge>
            )}
            {compartida && (
              <Badge tone="info">
                <Share2 size={12} aria-hidden />{' '}
                {compartida.rol === 'ver' ? 'Solo lectura' : 'Compartida'}
              </Badge>
            )}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-ink-muted">Socios</dt>
            <dd className="mt-0.5 text-base font-semibold">{n.miembros.length}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Aportado</dt>
            <dd className="mt-0.5 text-base font-semibold">{formatCOP(fondo)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Prestado</dt>
            <dd className="mt-0.5 text-base font-semibold">{formatCOP(capital)}</dd>
          </div>
        </dl>
        <p className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-brand-700">
          Abrir natillera
          <ArrowRight
            size={16}
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </p>
      </Link>
    </li>
  )
}

function NuevaNatilleraDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const crear = useNatilleraStore((s) => s.crearNatillera)
  const navigate = useNavigate()
  const anioActual = new Date().getFullYear()
  const [nombre, setNombre] = useState('')
  const [anio, setAnio] = useState(String(anioActual))
  const [cuota, setCuota] = useState(100_000)
  const [intento, setIntento] = useState(false)

  const errorNombre =
    intento && nombre.trim() === '' ? 'Escribe un nombre para la natillera.' : undefined
  const anioNum = Number(anio)
  const errorAnio =
    intento && !(anioNum >= 2000 && anioNum <= 2100) ? 'Año entre 2000 y 2100.' : undefined

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (nombre.trim() === '' || !(anioNum >= 2000 && anioNum <= 2100)) return
    const id = crear({ nombre, anio: anioNum, config: { cuotaBase: cuota } })
    setNombre('')
    setIntento(false)
    onClose()
    navigate(`/n/${id}/miembros`)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nueva natillera"
      description="Podrás cambiar estos datos y las reglas en Configuración."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-nueva-natillera">
            Crear natillera
          </Button>
        </>
      }
    >
      <form id="form-nueva-natillera" onSubmit={enviar} className="grid gap-4" noValidate>
        <TextField
          label="Nombre"
          placeholder="Ej. Natillera Familia Pérez"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          error={errorNombre}
          autoFocus
          autoComplete="off"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Año del ciclo"
            inputMode="numeric"
            value={anio}
            onChange={(e) => setAnio(e.target.value.replace(/\D/g, '').slice(0, 4))}
            error={errorAnio}
          />
          <MoneyField
            label="Cuota mensual sugerida"
            value={cuota}
            onValueChange={setCuota}
            hint="Se propone al agregar socios."
          />
        </div>
      </form>
    </Dialog>
  )
}

export function NatillerasPage() {
  const natilleras = useNatilleraStore((s) => s.natilleras)
  const cargarEjemplo = useNatilleraStore((s) => s.cargarEjemplo)
  const importar = useNatilleraStore((s) => s.importar)
  const navigate = useNavigate()
  const notify = useToast()
  const [abrirNueva, setAbrirNueva] = useState(false)
  const archivoRef = useRef<HTMLInputElement>(null)

  const exportar = () => {
    const blob = new Blob([crearBackup(natilleras)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `natilleras-respaldo-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify('Respaldo descargado.')
  }

  const alElegirArchivo = async (file: File | undefined) => {
    if (!file) return
    const r = leerBackup(await file.text())
    if (!r.ok) return notify(r.error, 'error')
    const n = importar(r.natilleras)
    notify(`${n} natillera${n === 1 ? '' : 's'} importada${n === 1 ? '' : 's'}.`)
  }

  const verEjemplo = () => {
    navigate(`/n/${cargarEjemplo()}`)
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Marca />
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<FileUp size={16} aria-hidden />}
            onClick={() => archivoRef.current?.click()}
          >
            <span className="hidden sm:inline">Importar respaldo</span>
            <span className="sm:hidden">Importar</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Download size={16} aria-hidden />}
            onClick={exportar}
            disabled={natilleras.length === 0}
          >
            <span className="hidden sm:inline">Descargar respaldo</span>
            <span className="sm:hidden">Respaldo</span>
          </Button>
          <input
            ref={archivoRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Archivo de respaldo"
            onChange={(e) => {
              void alElegirArchivo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <main id="contenido">
        <section className="fade-in my-6 rounded-3xl bg-brand-800 p-6 text-white sm:p-10">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-brand-100">
            <PiggyBank size={16} aria-hidden /> Ahorro comunitario sin errores de hoja de cálculo
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            Lleva tu natillera al día y liquídala con un clic.
          </h1>
          <p className="mt-3 max-w-2xl text-[1.02rem] text-brand-100">
            Registra miembros, aportes, préstamos e intereses. Al final, genera un recibo de caja en
            PDF para cada socio con el detalle de sus aportes y rendimientos.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="gold"
              icon={<Plus size={18} aria-hidden />}
              onClick={() => setAbrirNueva(true)}
            >
              Nueva natillera
            </Button>
            <Button
              variant="secondary"
              className="border-transparent bg-white/10 text-white hover:bg-white/20"
              icon={<FlaskConical size={18} aria-hidden />}
              onClick={verEjemplo}
            >
              Ver ejemplo con datos reales
            </Button>
          </div>
        </section>

        <h2 className="mt-10 mb-4 text-xl font-bold">Mis natilleras</h2>
        {natilleras.length === 0 ? (
          <EmptyState
            icon={<Users size={28} />}
            title="Aún no tienes natilleras"
            description="Crea la primera para empezar a registrar socios y aportes, o carga el ejemplo basado en el Excel de la Natillera Estrada para ver cómo funciona."
            action={
              <>
                <Button icon={<Plus size={18} aria-hidden />} onClick={() => setAbrirNueva(true)}>
                  Crear mi natillera
                </Button>
                <Button variant="secondary" onClick={verEjemplo}>
                  Cargar ejemplo
                </Button>
              </>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {natilleras.map((n) => (
              <TarjetaNatillera key={n.id} n={n} />
            ))}
          </ul>
        )}
      </main>

      <NuevaNatilleraDialog open={abrirNueva} onClose={() => setAbrirNueva(false)} />
    </div>
  )
}
