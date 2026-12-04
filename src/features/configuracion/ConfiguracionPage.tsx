import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useNatilleraStore } from '@/data/store'
import { Button } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/Dialog'
import { MoneyField, SelectField, TextField } from '@/ui/Field'
import { Callout, PageHeader } from '@/ui/misc'
import { useToast } from '@/ui/Toast'
import { nombreMes } from '@/domain/dates'
import { useNatilleraActual } from '../layout/useNatilleraActual'

const pct = (v: number) => String(Math.round(v * 100000) / 1000).replace('.', ',')
const aNum = (t: string) => Number(t.replace(',', '.'))

export function ConfiguracionPage() {
  const { natillera: n, bloqueada, liquidada } = useNatilleraActual()
  const actualizar = useNatilleraStore((s) => s.actualizarNatillera)
  const eliminar = useNatilleraStore((s) => s.eliminarNatillera)
  const notify = useToast()
  const navigate = useNavigate()
  const c = n.config

  const [nombre, setNombre] = useState(n.nombre)
  const [anio, setAnio] = useState(String(n.anio))
  const [mesInicio, setMesInicio] = useState(String(c.mesInicio))
  const [periodos, setPeriodos] = useState(String(c.periodos))
  const [cuotaBase, setCuotaBase] = useState(c.cuotaBase)
  const [valorRifa, setValorRifa] = useState(c.valorRifa)
  const [multaPorDia, setMultaPorDia] = useState(c.multaPorDia)
  const [tasa, setTasa] = useState(pct(c.tasaInteresMensual))
  const [gmf, setGmf] = useState(pct(c.gmf))
  const [cuotaManejo, setCuotaManejo] = useState(c.cuotaManejo)
  const [fechaCorte, setFechaCorte] = useState(c.fechaCorte)
  const [administrador, setAdministrador] = useState(c.administrador)
  const [ciudad, setCiudad] = useState(c.ciudad)
  const [borrar, setBorrar] = useState(false)
  const [intento, setIntento] = useState(false)

  const errNombre = intento && nombre.trim() === '' ? 'El nombre es obligatorio.' : undefined
  const nPer = Number(periodos)
  const errPer = intento && !(nPer >= 1 && nPer <= 36) ? 'Entre 1 y 36 meses.' : undefined
  const errTasa = intento && !(aNum(tasa) >= 0 && aNum(tasa) <= 100) ? 'Entre 0 y 100.' : undefined
  const errGmf = intento && !(aNum(gmf) >= 0 && aNum(gmf) <= 100) ? 'Entre 0 y 100.' : undefined

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (
      nombre.trim() === '' ||
      !(nPer >= 1 && nPer <= 36) ||
      !(aNum(tasa) >= 0 && aNum(tasa) <= 100) ||
      !(aNum(gmf) >= 0 && aNum(gmf) <= 100)
    )
      return
    actualizar(n.id, {
      nombre,
      anio: Number(anio) || n.anio,
      config: {
        mesInicio: Number(mesInicio),
        periodos: nPer,
        cuotaBase,
        valorRifa,
        multaPorDia,
        tasaInteresMensual: aNum(tasa) / 100,
        gmf: aNum(gmf) / 100,
        cuotaManejo,
        fechaCorte,
        administrador: administrador.trim(),
        ciudad: ciudad.trim(),
      },
    })
    notify('Configuración guardada.')
  }

  return (
    <div className="fade-in max-w-3xl">
      <PageHeader
        title="Configuración"
        subtitle="Las reglas con las que se calculan multas, rifas, intereses y la liquidación."
      />
      {liquidada && (
        <div className="mb-4">
          <Callout tone="warn">
            La natillera está liquidada. Reábrela desde Liquidación para cambiar reglas.
          </Callout>
        </div>
      )}
      <form onSubmit={guardar} noValidate>
        <fieldset disabled={bloqueada} className="grid gap-6">
          <section className="card grid gap-4 p-5">
            <h2 className="text-lg font-semibold">General</h2>
            <TextField
              label="Nombre de la natillera"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              error={errNombre}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="Año del ciclo"
                inputMode="numeric"
                value={anio}
                onChange={(e) => setAnio(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <SelectField
                label="Mes de inicio"
                value={mesInicio}
                onChange={(e) => setMesInicio(e.target.value)}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {nombreMes(i + 1).replace(/^./, (x) => x.toUpperCase())}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Meses del ciclo"
                inputMode="numeric"
                value={periodos}
                onChange={(e) => setPeriodos(e.target.value.replace(/\D/g, '').slice(0, 2))}
                error={errPer}
                hint="También = rifas esperadas."
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Administrador (aparece en los recibos)"
                value={administrador}
                onChange={(e) => setAdministrador(e.target.value)}
                autoComplete="off"
              />
              <TextField
                label="Ciudad (aparece en los recibos)"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                autoComplete="off"
              />
            </div>
          </section>

          <section className="card grid gap-4 p-5">
            <h2 className="text-lg font-semibold">Aportes, rifas y multas</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <MoneyField label="Cuota sugerida" value={cuotaBase} onValueChange={setCuotaBase} />
              <MoneyField
                label="Valor de cada rifa"
                value={valorRifa}
                onValueChange={setValorRifa}
              />
              <MoneyField
                label="Multa por día de mora"
                value={multaPorDia}
                onValueChange={setMultaPorDia}
              />
            </div>
          </section>

          <section className="card grid gap-4 p-5">
            <h2 className="text-lg font-semibold">Préstamos y liquidación</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Interés mensual de préstamos (%)"
                inputMode="decimal"
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
                error={errTasa}
              />
              <TextField
                label="Fecha de corte"
                type="date"
                value={fechaCorte}
                onChange={(e) => setFechaCorte(e.target.value)}
                hint="Hasta aquí se causan intereses de préstamos abiertos."
              />
              <TextField
                label="Gravamen al pagar (%)"
                inputMode="decimal"
                value={gmf}
                onChange={(e) => setGmf(e.target.value)}
                error={errGmf}
                hint="0,4 % equivale al 4 x mil."
              />
              <MoneyField
                label="Cuota de manejo por pago"
                value={cuotaManejo}
                onValueChange={setCuotaManejo}
              />
            </div>
          </section>
          <div>
            <Button type="submit">Guardar configuración</Button>
          </div>
        </fieldset>
      </form>

      <section className="mt-10 rounded-2xl border border-danger-600/30 bg-danger-50 p-5">
        <h2 className="text-lg font-semibold text-danger-700">Zona de peligro</h2>
        <p className="mt-1 mb-3 text-sm text-ink-soft">
          Eliminar la natillera borra socios, aportes, préstamos y liquidación. Descarga un respaldo
          antes desde la pantalla de inicio.
        </p>
        <Button
          variant="danger"
          icon={<Trash2 size={18} aria-hidden />}
          onClick={() => setBorrar(true)}
        >
          Eliminar natillera
        </Button>
      </section>
      <ConfirmDialog
        open={borrar}
        onCancel={() => setBorrar(false)}
        onConfirm={() => {
          eliminar(n.id)
          notify('Natillera eliminada.')
          navigate('/')
        }}
        title="¿Eliminar la natillera?"
        confirmLabel="Sí, eliminar todo"
        description={
          <>
            Se borrará <strong>{n.nombre}</strong> con todos sus datos. No se puede deshacer.
          </>
        }
      />
    </div>
  )
}
