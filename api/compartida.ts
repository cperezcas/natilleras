import { BlobNotFoundError, BlobPreconditionFailedError, del, get, put } from '@vercel/blob'
import { ConflictoError, manejar, type Almacen, type DocCompartido } from '../server/compartidas.js'

const ruta = (id: string) => `compartidas/${id}.json`

/** Almacén sobre Vercel Blob (privado). Usa `BLOB_READ_WRITE_TOKEN`, que Vercel define solo. */
const almacen: Almacen = {
  async leer(id) {
    try {
      const r = await get(ruta(id), { access: 'private', useCache: false })
      if (!r || r.statusCode !== 200) return null
      const doc = JSON.parse(await new Response(r.stream).text()) as DocCompartido
      return { doc, etag: r.blob.etag }
    } catch (e) {
      if (e instanceof BlobNotFoundError) return null
      throw e
    }
  },
  async escribir(id, doc, { crear, ifMatch }) {
    try {
      const r = await put(ruta(id), JSON.stringify(doc), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: !crear,
        ...(ifMatch ? { ifMatch } : {}),
      })
      return { etag: r.etag }
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) throw new ConflictoError()
      throw e
    }
  },
  async borrar(id) {
    await del(ruta(id))
  },
}

const atender = async (request: Request): Promise<Response> => {
  try {
    return await manejar(request, almacen)
  } catch (e) {
    console.error('compartida', e)
    return new Response(JSON.stringify({ error: 'Error del servidor. Intenta de nuevo.' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
}

export const GET = atender
export const POST = atender
export const PUT = atender
export const DELETE = atender
