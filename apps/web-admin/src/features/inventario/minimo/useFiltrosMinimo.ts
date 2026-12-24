import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

const leer = (parametros: URLSearchParams) => ({
  ...leerBase(parametros),
  categoria: parametros.get('categoria') ?? '',
  anaquel: parametros.get('anaquel') ?? '',
})

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirBase(filtros)
  if (filtros.categoria) parametros.set('categoria', filtros.categoria)
  if (filtros.anaquel) parametros.set('anaquel', filtros.anaquel)

  return parametros
}

export const useFiltrosMinimo = () => useFiltrosUrl(leer, escribir)
