import { backupSchema } from './schema'
import type { Natillera } from '@/domain/types'

export function crearBackup(natilleras: Natillera[], ahora: Date = new Date()): string {
  return JSON.stringify(
    { app: 'natilleras', version: 1, exportadoEn: ahora.toISOString(), natilleras },
    null,
    2,
  )
}

export type ResultadoImportacion =
  { ok: true; natilleras: Natillera[] } | { ok: false; error: string }

export function leerBackup(texto: string): ResultadoImportacion {
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' }
  }
  const r = backupSchema.safeParse(json)
  if (!r.success) {
    const primero = r.error.issues[0]
    const donde = primero?.path.join('.') ?? ''
    return {
      ok: false,
      error: `Respaldo inválido${donde ? ` (${donde})` : ''}: ${primero?.message ?? ''}`,
    }
  }
  return { ok: true, natilleras: r.data.natilleras as unknown as Natillera[] }
}
