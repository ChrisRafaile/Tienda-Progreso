import { useCallback, useState } from 'react'
import { listarProveedores } from '@/features/compras/api'
import { nombreDe } from '@/features/compras/tipos'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

export interface Elegido {
  id: number
  nombre: string
}

interface Props {
  elegido: Elegido | undefined
  elegir: (proveedor: Elegido | undefined) => void
  error: string | undefined
}

function Candidatos({ q, elegir }: { q: string; elegir: Props['elegir'] }) {
  const consultar = useCallback(async () => (q ? listarProveedores({ q, pagina: 1, inactivos: false }) : undefined), [q])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (!q) return null
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Skeleton aria-label="Buscando proveedor" className="h-11" />
  if (datos.proveedores.length === 0) return <p className="text-sm text-muted-foreground">{`Nada coincide con «${q}».`}</p>

  return (
    <ul className="divide-y rounded-md border text-sm">
      {datos.proveedores.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-1.5">
          <span>
            <span className="font-semibold text-foreground">{nombreDe(p)}</span>{' '}
            <span className="dato text-xs text-muted-foreground">{p.ruc}</span>
          </span>
          <Button variant="outline" data-parada aria-label={`Elegir ${nombreDe(p)}`} onClick={() => elegir({ id: p.id, nombre: nombreDe(p) })}>
            Elegir
          </Button>
        </li>
      ))}
    </ul>
  )
}

export function SelectorProveedor({ elegido, elegir, error }: Props) {
  const [q, setQ] = useState('')

  if (elegido) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-foreground">
          Proveedor: <span className="font-semibold">{elegido.nombre}</span>
        </p>
        <Button variant="outline" onClick={() => elegir(undefined)}>
          Cambiar proveedor
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div onKeyDown={moverEntreResultados} className="flex flex-col gap-2">
      <Buscador inicial="" etiqueta="Buscar proveedor" pista="Proveedor: RUC o nombre" region="Elegir proveedor" onCambio={setQ} onEnviar={(texto) => setQ(texto.trim())} />
      <Candidatos q={q} elegir={(proveedor) => {
        setQ('')
        elegir(proveedor)
      }} />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
