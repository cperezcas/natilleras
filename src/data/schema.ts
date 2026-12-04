import { z } from 'zod'
import type { Natillera } from '@/domain/types'

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
const entero = z.number().int().nonnegative()

const config = z.object({
  cuotaBase: entero,
  periodos: z.number().int().min(1).max(36),
  mesInicio: z.number().int().min(1).max(12),
  valorRifa: entero,
  multaPorDia: entero,
  tasaInteresMensual: z.number().min(0).max(1),
  gmf: z.number().min(0).max(1),
  cuotaManejo: entero,
  fechaCorte: iso,
  administrador: z.string(),
  ciudad: z.string(),
})

const aporte = z.object({
  miembroId: z.string(),
  periodo: z.number().int().min(1),
  monto: entero,
  fecha: iso.optional(),
  rifaPagada: z.boolean(),
  diasMora: entero,
  multaPagada: z.boolean(),
})

const rifa = z.object({
  id: z.string(),
  nombre: z.string().min(1),
  periodo: z.number().int().min(1),
  premio: z.string(),
  valorPremio: entero,
  boletasPorMiembro: entero,
  valorBoleta: entero,
  boletasVendidas: entero.optional(),
})

const detalleRifaLiquidada = z.object({
  rifaId: z.string(),
  nombre: z.string(),
  periodo: z.number(),
  premio: z.string(),
  valorPremio: z.number(),
  boletasVendidas: z.number(),
  valorBoleta: z.number(),
  recaudado: z.number(),
  rendimiento: z.number(),
  porSocio: z.number(),
})

const resumenPrestamo = z.object({
  prestamoId: z.string(),
  monto: z.number(),
  hasta: iso,
  mesesCausados: z.number(),
  interesesCausados: z.number(),
  capitalPagado: z.number(),
  interesesPagados: z.number(),
  saldoCapital: z.number(),
  interesesPendientes: z.number(),
  deuda: z.number(),
  cerrado: z.boolean(),
  soloInteresesPendientes: z.boolean().optional(),
})

const ajuste = z.object({
  id: z.string(),
  miembroId: z.string(),
  concepto: z.string(),
  tipo: z.enum(['descuento', 'bonificacion']),
  valor: entero,
})

const socio = z.object({
  numero: z.number(),
  miembroId: z.string(),
  nombre: z.string(),
  documento: z.string(),
  telefono: z.string(),
  email: z.string(),
  cuota: z.number(),
  mesesPagados: z.number(),
  totalAportado: z.number(),
  rifasPagadas: z.number(),
  ingresoRifasPagadas: z.number(),
  deduccionRifas: z.number(),
  multasGeneradas: z.number(),
  deduccionMultas: z.number(),
  aporteALiquidar: z.number(),
  participaMultas: z.boolean(),
  participaRifas: z.boolean(),
  participaIntereses: z.boolean(),
  externo: z.boolean().optional(),
  rendimientoMultas: z.number(),
  rendimientoRifas: z.number(),
  rendimientoRifasEventos: z.number().optional(),
  rendimientoIntereses: z.number(),
  subtotal: z.number(),
  deudaPrestamos: z.number(),
  ajustesDescuento: z.number(),
  ajustesBonificacion: z.number(),
  premiosGanados: z.number().optional(),
  premiosDetalle: z.array(z.object({ descripcion: z.string(), valor: z.number() })).optional(),
  gmf: z.number(),
  cuotaManejo: z.number(),
  totalDeducciones: z.number(),
  totalAPagar: z.number(),
  aportesDetalle: z.array(
    z.object({
      periodo: z.number(),
      monto: z.number(),
      rifaPagada: z.boolean(),
      diasMora: z.number(),
    }),
  ),
  prestamos: z.array(resumenPrestamo),
  ajustes: z.array(ajuste),
})

const liquidacion = z.object({
  fecha: iso,
  fechaCorte: iso,
  totales: z.record(z.string(), z.number()),
  socios: z.array(socio),
  advertencias: z.array(z.string()),
  rifas: z.array(detalleRifaLiquidada).optional(),
})

export const natilleraSchema = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  anio: z.number().int(),
  estado: z.enum(['abierta', 'liquidada']),
  config,
  miembros: z.array(
    z.object({
      id: z.string(),
      nombre: z.string().min(1),
      documento: z.string(),
      telefono: z.string(),
      email: z.string(),
      cuota: entero,
      participaMultas: z.boolean(),
      participaRifas: z.boolean(),
      participaIntereses: z.boolean(),
      externo: z.boolean().optional(),
    }),
  ),
  aportes: z.array(aporte),
  prestamos: z.array(
    z.object({
      id: z.string(),
      miembroId: z.string(),
      fecha: iso,
      monto: entero,
      tasaMensual: z.number().min(0).max(1),
      interesHasta: iso.optional(),
      nota: z.string().optional(),
      pagos: z.array(z.object({ id: z.string(), fecha: iso, capital: entero, intereses: entero })),
    }),
  ),
  premios: z.array(
    z.object({
      id: z.string(),
      fecha: iso,
      descripcion: z.string(),
      valor: entero,
      ganadorId: z.string().optional(),
      entregado: z.boolean().optional(),
    }),
  ),
  // Respaldos anteriores a las rifas no la traen: se asume vacía.
  rifas: z.array(rifa).default([]),
  ajustes: z.array(ajuste),
  liquidacion: liquidacion.optional(),
  creadaEn: z.string(),
})

export const backupSchema = z.object({
  app: z.literal('natilleras'),
  version: z.literal(1),
  exportadoEn: z.string(),
  natilleras: z.array(natilleraSchema),
})

export type Backup = z.infer<typeof backupSchema>

export function parseNatillera(data: unknown): Natillera {
  return natilleraSchema.parse(data) as unknown as Natillera
}
