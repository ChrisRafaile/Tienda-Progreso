import { aDecimal, cantidad, sinPrecio } from '@/features/catalogo/formato'
import type { Codigo, DatosRepuesto, Repuesto } from '@/features/catalogo/tipos'

/** Lo que dice el formulario. Un campo deshabilitado (el precio, sin permiso) no viaja. */
export function leerFormulario(formulario: HTMLFormElement, codigos: Codigo[]): DatosRepuesto {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()

  return {
    sku: texto('sku'),
    nombre: texto('nombre'),
    marca: texto('marca'),
    categoria: texto('categoria') || null,
    unidad_medida: texto('unidad_medida') as DatosRepuesto['unidad_medida'],
    ubicacion: texto('ubicacion') || null,
    descripcion: texto('descripcion') || null,
    stock_minimo: aDecimal(texto('stock_minimo')) || '0',
    ...(datos.has('precio_venta') && { precio_venta: aDecimal(texto('precio_venta')) || '0' }),
    ...(datos.has('tiene_activo') && { activo: datos.has('activo') }),
    codigos: codigos.map(({ tipo, codigo }) => ({ tipo, codigo: codigo.trim() })),
  }
}

/** El repuesto tal como lo leería el formulario sin tocar nada. */
function original(r: Repuesto): Record<string, unknown> {
  return {
    ...r,
    stock_minimo: cantidad(r.stock_minimo),
    precio_venta: sinPrecio(r.precio_venta) ? '0' : r.precio_venta,
    codigos: r.codigos.map(({ tipo, codigo }) => ({ tipo, codigo })),
  }
}

/** Al editar se envía solo lo que cambió. */
export function cambios(datos: DatosRepuesto, repuesto: Repuesto): Partial<DatosRepuesto> {
  const antes = original(repuesto)

  return Object.fromEntries(Object.entries(datos).filter(([campo, valor]) => JSON.stringify(valor) !== JSON.stringify(antes[campo])))
}
