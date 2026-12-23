import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { listarRepuestos } from '@/features/catalogo/api'
import type { RepuestoDeLinea } from '@/features/compras/facturas/tipos'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

type Agregar = (repuesto: RepuestoDeLinea) => void

function Candidatos({ q, agregar }: { q: string; agregar: Agregar }) {
  const consultar = useCallback(async () => (q ? listarRepuestos({ q }) : undefined), [q])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (!q) return null
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Skeleton aria-label="Buscando repuesto" className="h-11" />
  if (datos.repuestos.length === 0) return <p className="text-sm text-muted-foreground">{`Nada coincide con «${q}».`}</p>

  return (
    <>
      <ul className="divide-y rounded-md border text-sm">
        {datos.repuestos.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-1.5">
            <span>
              <span className="font-semibold text-foreground">{r.nombre}</span>{' '}
              <span className="dato text-xs text-muted-foreground">{r.sku}</span>
            </span>
            <Button variant="outline" data-parada aria-label={`Agregar ${r.nombre}`} onClick={() => agregar(r)}>
              <Plus aria-hidden className="size-4" />
              Agregar
            </Button>
          </li>
        ))}
      </ul>
      {datos.total > datos.por_pagina && <p className="text-sm text-muted-foreground">Hay más resultados: afina la búsqueda.</p>}
    </>
  )
}

/**
 * Para agregar líneas. El lector envía Enter: con un solo resultado lo agrega y el foco sigue
 * aquí para la siguiente lectura. Agregar no guarda nada.
 */
export function SelectorRepuesto({ agregar }: { agregar: Agregar }) {
  const [q, setQ] = useState('')

  async function leido(texto: string) {
    const buscado = texto.trim()
    if (!buscado) return setQ('')
    // Sin «solo lo último»: dos lecturas seguidas son dos repuestos.
    const hallado = await listarRepuestos({ q: buscado }).catch(() => undefined)
    const unico = hallado?.total === 1 ? hallado.repuestos[0] : undefined
    if (unico) agregar(unico)
    setQ(unico ? '' : buscado)
  }

  return (
    <div onKeyDown={moverEntreResultados} className="flex flex-col gap-2">
      <Buscador inicial="" etiqueta="Buscar repuesto para agregar" pista="Nombre, SKU o código" region="Agregar repuesto" autoFocus={false} onCambio={setQ} onEnviar={(texto) => void leido(texto)} />
      <Candidatos
        q={q}
        agregar={(repuesto) => {
          setQ('')
          agregar(repuesto)
        }}
      />
    </div>
  )
}
