import type { DatosProveedor, Proveedor } from '@/features/compras/tipos'

/** Lo que dice el formulario. La casilla «activo» solo existe al editar. */
export function leerProveedor(formulario: HTMLFormElement, editando: boolean): DatosProveedor {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
  const opcional = (nombre: string) => texto(nombre) || null

  return {
    ruc: texto('ruc'),
    razon_social: texto('razon_social'),
    nombre_comercial: opcional('nombre_comercial'),
    direccion: opcional('direccion'),
    contacto: opcional('contacto'),
    telefono: opcional('telefono'),
    correo: opcional('correo'),
    dias_credito: opcional('dias_credito'),
    dias_entrega: opcional('dias_entrega'),
    ...(editando && { activo: datos.has('activo') }),
  }
}

/** Al editar se envía solo lo que cambió. */
export function cambios(datos: DatosProveedor, antes: Proveedor): Partial<DatosProveedor> {
  return Object.fromEntries(
    Object.entries(datos).filter(([campo, valor]) => String(valor ?? '') !== String(antes[campo as keyof Proveedor] ?? '')),
  )
}
