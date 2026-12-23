import { Link2 } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { listarRepuestos } from '@/features/catalogo/api'
import { Buscador } from '@/shared/ui/buscador'
import { Disponibilidad } from '@/features/catalogo/equivalencias/Disponibilidad'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import type { Repuesto } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

interface Props {
  repuestoId: number
  enlazados: number[]
  ocupado: boolean
  enlazar: (otro: Repuesto) => void
}

/**
 * Busca el sustituto y lo enlaza con un clic. El Enter del lector solo busca: si dejara el foco
 * en «Enlazar», la siguiente lectura lo activaría sin querer.
 */
export function AnadirEquivalente(props: Props) {
  const [q, setQ] = useState('')
  const contenedor = useRef<HTMLDivElement>(null)

  function elegir(otro: Repuesto) {
    // El botón desaparece al enlazar: el foco vuelve a donde se escanea el siguiente.
    contenedor.current?.querySelector('input')?.focus()
    props.enlazar(otro)
  }

  return (
    <div ref={contenedor} onKeyDown={moverEntreResultados} className="flex flex-col gap-2 border-t pt-3">
      <Buscador inicial="" etiqueta="Buscar sustituto para enlazar" pista="Nombre, SKU o código" region="Buscar sustituto" autoFocus onCambio={setQ} onEnviar={(texto) => setQ(texto.trim())} />
      <Candidatos {...props} q={q} enlazar={elegir} />
    </div>
  )
}

function Candidatos({ q, repuestoId, enlazados, ocupado, enlazar }: Props & { q: string }) {
  const consultar = useCallback(async () => (q ? listarRepuestos({ q }) : undefined), [q])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (!q) return <p className="text-sm text-muted-foreground">Escribe o escanea el nombre, SKU o código.</p>
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Skeleton aria-label="Buscando" className="h-11" />

  const candidatos = datos.repuestos.filter((r) => r.id !== repuestoId)
  if (candidatos.length === 0) return <p className="text-sm text-muted-foreground">{`Nada coincide con «${q}».`}</p>

  return (
    <>
      <ul className="divide-y rounded-md border text-sm">
        {candidatos.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2.5 transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none"
          >
            <div className="min-w-48 flex-1">
              <p className="font-semibold text-foreground">{r.nombre}</p>
              <p className="text-xs text-muted-foreground">
                {r.marca} · <span className="dato">{r.sku}</span>
              </p>
            </div>
            <Disponibilidad stock={r.stock_actual} />
            {enlazados.includes(r.id) ? (
              <span className="text-xs font-medium text-muted-foreground">Ya enlazado</span>
            ) : (
              <Button variant="outline" data-parada disabled={ocupado} aria-label={`Enlazar ${r.nombre}`} onClick={() => enlazar(r)}>
                <Link2 aria-hidden className="size-4" />
                Enlazar
              </Button>
            )}
          </li>
        ))}
      </ul>
      {datos.total > datos.por_pagina && <p className="text-sm text-muted-foreground">Hay más resultados: afina la búsqueda.</p>}
    </>
  )
}
