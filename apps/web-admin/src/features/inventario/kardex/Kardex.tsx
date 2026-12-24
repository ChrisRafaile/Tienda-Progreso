import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { pedirKardex } from '@/features/inventario/kardex/api'
import { Filtros } from '@/features/inventario/kardex/Filtros'
import { TablaKardex } from '@/features/inventario/kardex/TablaKardex'
import type { FiltrosKardex } from '@/features/inventario/kardex/tipos'
import { mensajeDe } from '@/shared/api'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const SIN_FILTROS: FiltrosKardex = { tipo: '', desde: '', hasta: '' }

function useKardex(repuestoId: number, stock: string) {
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [pagina, setPagina] = useState(1)
  const alReves = Boolean(filtros.desde && filtros.hasta && filtros.hasta < filtros.desde)
  const { tipo, desde } = filtros
  const hasta = alReves ? '' : filtros.hasta
  const consultar = useCallback(() => pedirKardex(repuestoId, { tipo, desde, hasta }, pagina), [repuestoId, tipo, desde, hasta, pagina])
  const consulta = useConsulta(consultar)
  // Otro stock en la ficha es que entró o salió algo (un ingreso, un ajuste): se vuelve a leer.
  const [visto, setVisto] = useState(stock)
  if (visto !== stock) {
    setVisto(stock)
    consulta.recargar()
  }

  function filtrar(cambios: Partial<FiltrosKardex>) {
    setFiltros((previos) => ({ ...previos, ...cambios }))
    setPagina(1)
  }

  return { ...consulta, filtros, alReves, filtrar, irA: setPagina, filtrado: Boolean(tipo || desde || hasta) }
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando kardex" className="flex flex-col gap-2">
      {[1, 2, 3].map((n) => (
        <Skeleton key={n} className="h-10" />
      ))}
    </div>
  )
}

function Vacio({ filtrado, quitar }: { filtrado: boolean; quitar: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        {filtrado ? 'Ningún movimiento con esos filtros.' : 'Este repuesto todavía no tiene movimientos.'}
      </p>
      {filtrado ? (
        <Button variant="outline" onClick={quitar}>
          Quitar filtros
        </Button>
      ) : (
        <Link to="/conteo" className={buttonVariants({ variant: 'outline' })}>
          Ir al conteo inicial
        </Link>
      )}
    </div>
  )
}

/** Cada entrada y salida del repuesto, con quién y por qué. */
export function Kardex({ repuestoId, stock }: { repuestoId: number; stock: string }) {
  const { datos, error, recargar, filtros, alReves, filtrar, irA, filtrado } = useKardex(repuestoId, stock)
  const sinNada = datos?.total === 0 && !filtrado

  return (
    <Seccion titulo="Kardex">
      <div className="flex flex-col gap-3 p-4">
        {!sinNada && <Filtros filtros={filtros} alReves={alReves} onCambio={filtrar} />}
        {error ? <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} /> : !datos && <Cargando />}
        {!error && datos && datos.total === 0 && <Vacio filtrado={filtrado} quitar={() => filtrar(SIN_FILTROS)} />}
        {!error && datos && datos.total > 0 && (
          <>
            <TablaKardex movimientos={datos.movimientos} />
            <Paginacion {...datos} irA={irA} />
          </>
        )}
      </div>
    </Seccion>
  )
}
