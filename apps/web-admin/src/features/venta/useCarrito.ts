import { useState } from 'react'
import { pedirRepuesto } from '@/features/catalogo/api'
import { dinero, sinPrecio } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { milesimas } from '@/features/venta/cuenta'
import type { LineaVenta } from '@/features/venta/tipos'
import { mensajeDe } from '@/shared/api'

const nueva = (r: Repuesto): LineaVenta => ({
  id: r.id,
  sku: r.sku,
  nombre: r.nombre,
  precio: r.precio_venta,
  stock: r.stock_actual,
  cantidad: '1',
  rebaja: '',
})

/** Leer dos veces el mismo repuesto son dos unidades. */
const unaMas = (linea: LineaVenta) => ({ ...linea, cantidad: String(((milesimas(linea.cantidad) ?? 0) + 1000) / 1000) })

export function useCarrito() {
  const [lineas, setLineas] = useState<LineaVenta[]>([])
  const [aviso, setAviso] = useState('')
  /** Lo que la API no aceptó, por repuesto. */
  const [rechazos, setRechazos] = useState<Record<number, string>>({})

  const cambiar = (id: number, cambios: Partial<LineaVenta>) =>
    setLineas((todas) => todas.map((l) => (l.id === id ? { ...l, ...cambios } : l)))
  const olvidar = (id: number) => setRechazos((previos) => ({ ...previos, [id]: '' }))

  function agregar(repuesto: Repuesto) {
    if (sinPrecio(repuesto.precio_venta)) return setAviso(`${repuesto.nombre} no tiene precio: lo pone el administrador.`)
    setAviso(`Agregado: ${repuesto.nombre}.`)
    setLineas((todas) =>
      todas.some((l) => l.id === repuesto.id)
        ? todas.map((l) => (l.id === repuesto.id ? unaMas(l) : l))
        : [...todas, nueva(repuesto)],
    )
  }

  /** Trae precio y stock de ahora. */
  async function refrescar(id: number) {
    try {
      const { repuesto } = await pedirRepuesto(String(id))
      const antes = lineas.find((l) => l.id === id)?.precio
      cambiar(id, { precio: repuesto.precio_venta, stock: repuesto.stock_actual })
      if (antes !== repuesto.precio_venta) setAviso(`${repuesto.nombre}: precio actualizado a ${dinero(repuesto.precio_venta)}.`)
    } catch (error) {
      setAviso(mensajeDe(error))
    }
  }

  return {
    lineas,
    aviso,
    rechazos,
    agregar,
    refrescar,
    editar: (id: number, cambios: Partial<LineaVenta>) => {
      olvidar(id)
      cambiar(id, cambios)
    },
    quitar: (id: number) => {
      olvidar(id)
      setLineas((todas) => todas.filter((l) => l.id !== id))
    },
    rechazar: setRechazos,
    vaciar: () => {
      setLineas([])
      setRechazos({})
      setAviso('')
    },
  }
}
