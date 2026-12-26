import { FileText } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { AnteSunat } from '@/features/comprobantes/AnteSunat'
import { listarComprobantes } from '@/features/comprobantes/api'
import { Filtros } from '@/features/comprobantes/Filtros'
import { ComprobantesCargando, TablaComprobantes } from '@/features/comprobantes/TablaComprobantes'
import type { FiltrosComprobantes, PaginaComprobantes } from '@/features/comprobantes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { Buscador } from '@/shared/ui/buscador'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { rangoAlReves } from '@/shared/ui/rango-fechas'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

const SIN_FILTROS: FiltrosComprobantes = { desde: '', hasta: '', tipo: '', estado: '' }
const CAMPOS = Object.keys(SIN_FILTROS) as (keyof FiltrosComprobantes)[]

const leer = (parametros: URLSearchParams) => ({
  ...leerBase(parametros),
  ...(Object.fromEntries(CAMPOS.map((c) => [c, parametros.get(c) ?? ''])) as unknown as FiltrosComprobantes),
})

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirBase(filtros)
  CAMPOS.forEach((c) => filtros[c] && parametros.set(c, filtros[c]))

  return parametros
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaComprobantes>> & {
  esAdmin: boolean
  filtrado: boolean
  quitar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, esAdmin, filtrado, quitar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.comprobantes.length === 0)) return <ComprobantesCargando />
  if (datos.total === 0) {
    return (
      <EstadoVacio Icono={FileText} mensaje={filtrado ? 'Ningún comprobante coincide.' : 'Todavía no hay comprobantes.'}>
        {filtrado ? (
          <Button variant="outline" onClick={quitar}>
            Quitar filtros
          </Button>
        ) : (
          esAdmin && (
            <Link to="/vender" className={buttonVariants({ variant: 'outline' })}>
              Ir a vender
            </Link>
          )
        )}
      </EstadoVacio>
    )
  }

  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaComprobantes comprobantes={datos.comprobantes} enlazar={esAdmin} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaComprobantes({ esAdmin }: { esAdmin: boolean }) {
  const { q, pagina, desde, hasta, tipo, estado, filtrar } = useFiltrosUrl(leer, escribir)
  const hastaValido = rangoAlReves({ desde, hasta }) ? '' : hasta
  const consultar = useCallback(
    () => listarComprobantes({ q, desde, hasta: hastaValido, tipo, estado }, pagina),
    [q, desde, hastaValido, tipo, estado, pagina],
  )
  const consulta = useConsulta<PaginaComprobantes>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5">
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Comprobantes</h1>
        <p className="text-sm text-muted-foreground">Boletas, facturas y notas de crédito emitidas.</p>
      </div>
      <AnteSunat />
      <Buscador
        etiqueta="Buscar comprobante"
        pista="Cliente, documento o número"
        inicial={q}
        onCambio={(texto) => filtrar({ q: texto })}
        onEnviar={(texto) => filtrar({ q: texto.trim() })}
      />
      <Filtros filtros={{ desde, hasta, tipo, estado }} onCambio={filtrar} />
      <Resultados
        {...consulta}
        esAdmin={esAdmin}
        filtrado={Boolean(q) || Boolean(desde || hasta || tipo || estado)}
        quitar={() => filtrar({ ...SIN_FILTROS, q: '' })}
        irA={irA}
      />
    </div>
  )
}
