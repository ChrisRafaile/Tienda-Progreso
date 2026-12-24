import type { Avance, FichaConteo } from '@/features/inventario/conteo/tipos'
import { pedir } from '@/shared/api'

export const pedirAvance = (pagina: number) => pedir<Avance>(`/conteo?pagina=${pagina}`)

export const pedirFichaConteo = (id: number) => pedir<FichaConteo>(`/repuestos/${id}/conteo`)

export const registrarConteo = (id: number, datos: { cantidad: string; costo_unitario?: string }, clave: string) =>
  pedir<FichaConteo>(`/repuestos/${id}/conteo`, { metodo: 'POST', cuerpo: datos, clave })
