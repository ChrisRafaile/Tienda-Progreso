import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { listarRepuestos } from '@/features/catalogo/api'
import type { Repuesto } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

interface Eleccion {
  /** El botón de cada resultado: «Agregar», «Contar». */
  verbo: string
  Icono: LucideIcon
  elegir: (repuesto: Repuesto) => void
  /** Qué ofrecer cuando no hay ninguno. */
  sinResultados?: ReactNode
}

function Candidatos({ q, verbo, Icono, elegir, sinResultados }: Eleccion & { q: string }) {
  const consultar = useCallback(async () => (q ? listarRepuestos({ q }) : undefined), [q])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (!q) return null
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Skeleton aria-label="Buscando repuesto" className="h-11" />
  if (datos.repuestos.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">{`Nada coincide con «${q}».`}</p>
        {sinResultados}
      </div>
    )
  }

  return (
    <>
      <ul className="divide-y rounded-md border text-sm">
        {datos.repuestos.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-1.5">
            <span>
              <span className="font-semibold text-foreground">{r.nombre}</span>{' '}
              <span className="dato text-xs text-muted-foreground">{r.sku}</span>
            </span>
            <Button variant="outline" data-parada aria-label={`${verbo} ${r.nombre}`} onClick={() => elegir(r)}>
              <Icono aria-hidden className="size-4" />
              {verbo}
            </Button>
          </li>
        ))}
      </ul>
      {datos.total > datos.por_pagina && <p className="text-sm text-muted-foreground">Hay más resultados: afina la búsqueda.</p>}
    </>
  )
}

type Props = Eleccion & {
  etiqueta: string
  region: string
  autoFocus?: boolean
  /** Para quien solo puede tener un repuesto abierto: vale la última lectura o elección. */
  soloUltima?: boolean
  /** Enter sin texto: nada que leer, se quiere seguir con otra cosa. */
  alVacio?: () => void
}

/**
 * Elegir un repuesto con lector o teclado. El lector envía Enter: con un solo resultado lo
 * elige y el texto queda seleccionado para la siguiente lectura. Elegir no guarda nada.
 */
export function LectorRepuesto({ etiqueta, region, autoFocus, soloUltima, alVacio, ...eleccion }: Props) {
  const [q, setQ] = useState('')
  const turno = useRef(0)

  function elegido(repuesto: Repuesto) {
    turno.current++
    setQ('')
    eleccion.elegir(repuesto)
  }

  async function leido(texto: string) {
    const buscado = texto.trim()
    const esta = ++turno.current
    if (!buscado) {
      setQ('')
      return alVacio?.()
    }
    const hallado = await listarRepuestos({ q: buscado }).catch(() => undefined)
    // En compras dos lecturas seguidas son dos líneas; donde solo cabe uno, la atrasada sobra.
    if (soloUltima && esta !== turno.current) return
    const unico = hallado?.total === 1 ? hallado.repuestos[0] : undefined
    if (unico) eleccion.elegir(unico)
    setQ(unico ? '' : buscado)
  }

  return (
    <div onKeyDown={moverEntreResultados} className="flex flex-col gap-2">
      <Buscador
        inicial=""
        etiqueta={etiqueta}
        pista="Nombre, SKU o código"
        region={region}
        {...(autoFocus !== undefined && { autoFocus })}
        onCambio={setQ}
        onEnviar={(texto) => void leido(texto)}
      />
      <Candidatos q={q} {...eleccion} elegir={elegido} />
    </div>
  )
}
