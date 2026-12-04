import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { formatCOP } from '@/domain/money'
import type { Miembro } from '@/domain/types'
import { Button, IconButton } from '@/ui/Button'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
import { MoneyField, Switch, TextField } from '@/ui/Field'
import { Badge, EmptyState, PageHeader, TableWrap, td, th } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { useNatilleraActual } from '../layout/useNatilleraActual'

type Borrador = Omit<Miembro, 'id'>

const vacio = (cuota: number): Borrador => ({
  nombre: '',
  documento: '',
  telefono: '',
  email: '',
  cuota,
  participaMultas: true,
  participaRifas: true,
  participaIntereses: true,
})

function MiembroDialog({
  natilleraId,
  cuotaBase,
  miembro,
  open,
  onClose,
}: {
  natilleraId: string
  cuotaBase: number
  miembro: Miembro | null
  open: boolean
  onClose: () => void
}) {
  const agregar = useNatilleraStore((s) => s.agregarMiembro)
  const actualizar = useNatilleraStore((s) => s.actualizarMiembro)
  const notify = useToast()
  const [b, setB] = useState<Borrador>(() => (miembro ? { ...miembro } : vacio(cuotaBase)))
  const [intento, setIntento] = useState(false)
  const set = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB((x) => ({ ...x, [k]: v }))

  const errNombre = intento && b.nombre.trim() === '' ? 'El nombre es obligatorio.' : undefined
  const errCuota =
    intento && !b.externo && b.cuota <= 0 ? 'La cuota debe ser mayor a cero.' : undefined
  const errEmail =
    b.email !== '' && !/^\S+@\S+\.\S+$/.test(b.email)
      ? 'Escribe un correo válido o déjalo vacío.'
      : undefined

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (b.nombre.trim() === '' || (!b.externo && b.cuota <= 0) || errEmail) return
    const datos = { ...b, nombre: b.nombre.trim().toUpperCase() }
    if (miembro) {
      actualizar(natilleraId, miembro.id, datos)
      notify('Socio actualizado.')
    } else {
      agregar(natilleraId, datos)
      notify('Socio agregado.')
    }
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={miembro ? 'Editar' : 'Nuevo socio o persona externa'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-miembro">
            {miembro ? 'Guardar cambios' : b.externo ? 'Agregar persona externa' : 'Agregar socio'}
          </Button>
        </>
      }
    >
      <form id="form-miembro" onSubmit={guardar} noValidate className="grid gap-4">
        <TextField
          label="Nombre completo"
          value={b.nombre}
          onChange={(e) => set('nombre', e.target.value)}
          error={errNombre}
          autoFocus
          autoComplete="off"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Documento (cédula)"
            inputMode="numeric"
            value={b.documento}
            onChange={(e) => set('documento', e.target.value)}
            hint="Aparece en el recibo."
            autoComplete="off"
          />
          <TextField
            label="Teléfono / WhatsApp"
            type="tel"
            value={b.telefono}
            onChange={(e) => set('telefono', e.target.value)}
            autoComplete="off"
          />
        </div>
        <TextField
          label="Correo electrónico (opcional)"
          type="email"
          value={b.email}
          onChange={(e) => set('email', e.target.value)}
          error={errEmail}
          autoComplete="off"
        />
        <Switch
          label="Es una persona externa (no aporta)"
          description="Para quien recibió un préstamo pero no es socio. No paga cuotas ni participa en repartos; los intereses de su préstamo se reparten entre todos los socios."
          checked={b.externo ?? false}
          onChange={(v) =>
            setB((x) =>
              v
                ? {
                    ...x,
                    externo: true,
                    cuota: 0,
                    participaIntereses: false,
                    participaRifas: false,
                    participaMultas: false,
                  }
                : {
                    ...x,
                    externo: false,
                    cuota: cuotaBase,
                    participaIntereses: true,
                    participaRifas: true,
                    participaMultas: true,
                  },
            )
          }
        />
        {!b.externo && (
          <MoneyField
            label="Cuota mensual"
            value={b.cuota}
            onValueChange={(v) => set('cuota', v)}
            error={errCuota}
          />
        )}
        <fieldset hidden={b.externo} className="rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-medium text-ink-soft">
            Participa en el reparto de…
          </legend>
          <Switch
            label="Intereses de préstamos"
            description="Proporcional a sus aportes."
            checked={b.participaIntereses}
            onChange={(v) => set('participaIntereses', v)}
          />
          <Switch
            label="Rifas"
            description="Partes iguales del fondo de rifas."
            checked={b.participaRifas}
            onChange={(v) => set('participaRifas', v)}
          />
          <Switch
            label="Multas"
            description="Partes iguales de las multas por mora."
            checked={b.participaMultas}
            onChange={(v) => set('participaMultas', v)}
          />
        </fieldset>
      </form>
    </Dialog>
  )
}

export function MiembrosPage() {
  const { natillera: n, bloqueada } = useNatilleraActual()
  const eliminar = useNatilleraStore((s) => s.eliminarMiembro)
  const notify = useToast()
  const [busqueda, setBusqueda] = useState('')
  const [edicion, setEdicion] = useState<{ miembro: Miembro | null } | null>(null)
  const [borrar, setBorrar] = useState<Miembro | null>(null)

  const filtrados = n.miembros.filter((m) =>
    `${m.nombre} ${m.documento}`.toLowerCase().includes(busqueda.trim().toLowerCase()),
  )
  const cuotaTotal = n.miembros.reduce((s, m) => s + m.cuota, 0)
  const externos = n.miembros.filter((m) => m.externo).length
  const socios = n.miembros.length - externos

  return (
    <div className="fade-in">
      <PageHeader
        title="Miembros"
        subtitle={`${socios} socios${externos > 0 ? ` y ${externos} persona${externos === 1 ? '' : 's'} externa${externos === 1 ? '' : 's'}` : ''} · ${formatCOP(cuotaTotal)} de cuotas por mes`}
        actions={
          <Button
            icon={<Plus size={18} aria-hidden />}
            disabled={bloqueada}
            onClick={() => setEdicion({ miembro: null })}
          >
            Agregar socio
          </Button>
        }
      />

      {n.miembros.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title="Aún no hay socios"
          description="Agrega a las personas que participan en la natillera, con su cuota mensual. Luego registrarás sus aportes mes a mes."
          action={
            <Button
              icon={<Plus size={18} aria-hidden />}
              disabled={bloqueada}
              onClick={() => setEdicion({ miembro: null })}
            >
              Agregar el primer socio
            </Button>
          }
        />
      ) : (
        <>
          <div className="relative mb-4 max-w-sm">
            <Search
              size={18}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              aria-label="Buscar socio por nombre o documento"
              placeholder="Buscar socio…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="block min-h-11 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-10 hover:border-ink-muted"
            />
          </div>
          <TableWrap label="Tabla de socios">
            <table className="w-full min-w-[40rem] border-collapse">
              <caption className="sr-only">
                Socios de la natillera con su cuota mensual y participación
              </caption>
              <thead className="border-b border-line bg-canvas">
                <tr>
                  <th scope="col" className={th}>
                    #
                  </th>
                  <th scope="col" className={th}>
                    Socio
                  </th>
                  <th scope="col" className={th}>
                    Contacto
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Cuota mensual
                  </th>
                  <th scope="col" className={th}>
                    Participa
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtrados.map((m) => {
                  const idx = n.miembros.indexOf(m) + 1
                  return (
                    <tr key={m.id} className="hover:bg-canvas">
                      <td className={`${td} text-ink-muted`}>{idx}</td>
                      <th scope="row" className={`${td} text-left font-semibold`}>
                        {m.nombre}
                        {m.externo && (
                          <span className="ml-2 align-middle">
                            <Badge tone="info">Externo</Badge>
                          </span>
                        )}
                        {m.documento && (
                          <span className="block text-sm font-normal text-ink-muted">
                            CC {m.documento}
                          </span>
                        )}
                      </th>
                      <td className={`${td} text-sm text-ink-soft`}>
                        {m.telefono || '—'}
                        {m.email && <span className="block text-ink-muted">{m.email}</span>}
                      </td>
                      <td className={`${td} num font-semibold`}>{formatCOP(m.cuota)}</td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={m.participaIntereses ? 'ok' : 'neutral'}>Intereses</Badge>
                          <Badge tone={m.participaRifas ? 'ok' : 'neutral'}>Rifas</Badge>
                          <Badge tone={m.participaMultas ? 'ok' : 'neutral'}>Multas</Badge>
                        </div>
                      </td>
                      <td className={`${td} text-right`}>
                        <div className="flex justify-end">
                          <IconButton
                            label={`Editar ${m.nombre}`}
                            disabled={bloqueada}
                            onClick={() => setEdicion({ miembro: m })}
                          >
                            <Pencil size={18} aria-hidden />
                          </IconButton>
                          <IconButton
                            label={`Eliminar ${m.nombre}`}
                            disabled={bloqueada}
                            onClick={() => setBorrar(m)}
                            className="text-danger-600"
                          >
                            <Trash2 size={18} aria-hidden />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtrados.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                      Ningún socio coincide con “{busqueda}”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </TableWrap>
        </>
      )}

      {edicion && (
        <MiembroDialog
          key={edicion.miembro?.id ?? 'nuevo'}
          natilleraId={n.id}
          cuotaBase={n.config.cuotaBase}
          miembro={edicion.miembro}
          open
          onClose={() => setEdicion(null)}
        />
      )}
      <ConfirmDialog
        open={borrar !== null}
        onCancel={() => setBorrar(null)}
        onConfirm={() => {
          if (borrar) {
            eliminar(n.id, borrar.id)
            notify(`${borrar.nombre} fue eliminado.`)
          }
          setBorrar(null)
        }}
        title="¿Eliminar este socio?"
        confirmLabel="Sí, eliminar"
        description={
          <>
            Se borrarán también sus <strong>aportes, préstamos y ajustes</strong>. Esta acción no se
            puede deshacer.
          </>
        }
      />
    </div>
  )
}
