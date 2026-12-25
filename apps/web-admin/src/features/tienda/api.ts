import type { Ambiente, CambioSeries, DatosTienda, Series } from '@/features/tienda/tipos'
import { pedir } from '@/shared/api'

export const pedirTienda = () => pedir<{ tienda: DatosTienda | null; ambiente: Ambiente }>('/tienda')

export const guardarTienda = (datos: DatosTienda) => pedir<{ tienda: DatosTienda }>('/tienda', { metodo: 'PUT', cuerpo: datos })

export const pedirSeries = (ambiente: Ambiente) => pedir<{ ambiente: Ambiente; series: Series }>(`/tienda/series?ambiente=${ambiente}`)

export const guardarSeries = (cambios: CambioSeries) =>
  pedir<{ ambiente: Ambiente; series: Series }>('/tienda/series', { metodo: 'PUT', cuerpo: cambios })
