const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'
const CLAVE_TOKEN = 'progreso.token'

export class ErrorApi extends Error {
  readonly estado: number
  /** Primer mensaje de cada campo rechazado por la API. */
  readonly campos: Record<string, string>

  constructor(estado: number, mensaje: string, campos: Record<string, string> = {}) {
    super(mensaje)
    this.estado = estado
    this.campos = campos
  }
}

export const leerToken = () => localStorage.getItem(CLAVE_TOKEN)
export const guardarToken = (token: string) => localStorage.setItem(CLAVE_TOKEN, token)
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN)

let avisarExpiracion = () => {}

/** Se llama cuando la API rechaza el token guardado. */
export function alExpirar(accion: () => void): () => void {
  avisarExpiracion = accion
  return () => {
    avisarExpiracion = () => {}
  }
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  cuerpo?: unknown
  /** Las escrituras de dinero o stock: repetir la misma clave no las duplica. */
  clave?: string
}

/** `getRandomValues` también funciona sin HTTPS, al probar desde otro equipo de la red. */
export const nuevaClave = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

async function enviar(ruta: string, { metodo = 'GET', cuerpo, clave }: Opciones = {}): Promise<Response> {
  const token = leerToken()
  const cabeceras: Record<string, string> = { Accept: 'application/json' }
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json'
  if (token) cabeceras.Authorization = `Bearer ${token}`
  if (clave) cabeceras['Idempotency-Key'] = clave

  let respuesta: Response
  try {
    const body = cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    respuesta = await fetch(BASE + ruta, { method: metodo, headers: cabeceras, body })
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor. Revisa la conexión e inténtalo de nuevo.')
  }

  if (respuesta.status === 401 && token) {
    borrarToken()
    avisarExpiracion()
  }
  return respuesta
}

export async function pedir<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const respuesta = await enviar(ruta, opciones)
  if (respuesta.status === 204) return undefined as T
  const datos: unknown = await respuesta.json().catch(() => null)
  if (!respuesta.ok || datos === null) throw fallo(respuesta.status, datos)
  return datos as T
}

export async function pedirArchivo(ruta: string): Promise<Blob> {
  const respuesta = await enviar(ruta)
  if (!respuesta.ok) throw fallo(respuesta.status, await respuesta.json().catch(() => null))
  return respuesta.blob()
}

function fallo(estado: number, datos: unknown): ErrorApi {
  if (estado >= 500) return new ErrorApi(estado, 'El servidor tuvo un problema. Inténtalo de nuevo en un momento.')

  const { message, errors = {} } = (datos ?? {}) as { message?: string; errors?: Record<string, string[]> }
  const campos = Object.fromEntries(Object.entries(errors).map(([campo, [primero = '']]) => [campo, primero]))
  return new ErrorApi(estado, Object.values(campos)[0] ?? message ?? 'Respuesta inesperada del servidor.', campos)
}

export function mensajeDe(error: unknown): string {
  return error instanceof ErrorApi ? error.message : 'Algo salió mal. Inténtalo de nuevo.'
}
