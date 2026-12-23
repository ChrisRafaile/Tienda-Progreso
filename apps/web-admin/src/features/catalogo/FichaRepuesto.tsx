import { ArrowLeft, Pencil } from 'lucide-react'
import { type ReactNode, useCallback } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { pedirRepuesto } from '@/features/catalogo/api'
import { Buscador } from '@/features/catalogo/Buscador'
import { Equivalencias } from '@/features/catalogo/equivalencias/Equivalencias'
import { DeBaja, Precio } from '@/features/catalogo/Etiquetas'
import { cantidad, dinero } from '@/features/catalogo/formato'
import { useAbrirBusqueda } from '@/features/catalogo/navegacion'
import { puedeEditar, type Repuesto, TIPOS_CODIGO, UNIDADES } from '@/features/catalogo/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const REJILLA = 'grid grid-cols-2 gap-4 rounded-lg border bg-surface p-4 sm:grid-cols-3'

function Dato({ nombre, mono, children }: { nombre: string; mono?: boolean; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{nombre}</dt>
      <dd className={mono ? 'dato break-words' : 'break-words'}>{children}</dd>
    </div>
  )
}

function Datos({ repuesto: r }: { repuesto: Repuesto }) {
  return (
    <dl className={REJILLA}>
      <Dato nombre="SKU" mono>{r.sku}</Dato>
      <Dato nombre="Marca">{r.marca}</Dato>
      <Dato nombre="Categoría">{r.categoria ?? '—'}</Dato>
      <Dato nombre="Anaquel" mono>{r.ubicacion ?? '—'}</Dato>
      <Dato nombre="Stock" mono>{cantidad(r.stock_actual)}</Dato>
      <Dato nombre="Stock mínimo" mono>{cantidad(r.stock_minimo)}</Dato>
      <Dato nombre="Unidad">{UNIDADES[r.unidad_medida]}</Dato>
      <Dato nombre="Precio de venta">
        <Precio valor={r.precio_venta} />
      </Dato>
      {r.costo_promedio !== undefined && (
        <Dato nombre="Costo promedio" mono>{dinero(r.costo_promedio)}</Dato>
      )}
    </dl>
  )
}

function Codigos({ codigos }: { codigos: Repuesto['codigos'] }) {
  return (
    <section aria-labelledby="titulo-codigos" className="rounded-lg border bg-surface p-4">
      <h2 id="titulo-codigos" className="text-base font-semibold">
        Códigos
      </h2>
      {codigos.length === 0 && <p className="text-sm text-muted-foreground">Sin códigos registrados.</p>}
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        {codigos.map((c) => (
          <li key={`${c.tipo}-${c.codigo}`} className="flex gap-3">
            <span className="w-28 text-muted-foreground">{TIPOS_CODIGO[c.tipo]}</span>
            <span className="dato break-all">{c.codigo}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Ficha({ repuesto, editor }: { repuesto: Repuesto; editor: boolean }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{repuesto.nombre}</h1>
        {!repuesto.activo && <DeBaja />}
        {editor && (
          <Link to={`/catalogo/${repuesto.id}/editar`} className={`${buttonVariants()} ml-auto`}>
            <Pencil aria-hidden className="size-4" />
            Editar
          </Link>
        )}
      </div>
      <Datos repuesto={repuesto} />
      <Codigos codigos={repuesto.codigos} />
      <Equivalencias key={repuesto.id} repuesto={repuesto} editor={editor} />
      {repuesto.descripcion && <p className="text-sm whitespace-pre-line">{repuesto.descripcion}</p>}
    </>
  )
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando repuesto" className="flex flex-col gap-4">
      <Skeleton className="h-6 w-64" />
      <div className={REJILLA}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <div key={n} className="flex flex-col gap-1">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}

const mensajeFicha = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 404 ? 'Ese repuesto no existe.' : mensajeDe(error)

function FichaCargada({ id, editor }: { id: string; editor: boolean }) {
  const consultar = useCallback(() => pedirRepuesto(id), [id])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (error) return <EstadoError mensaje={mensajeFicha(error)} reintentar={recargar} />
  if (cargando || !datos) return <Cargando />

  return <Ficha repuesto={datos.repuesto} editor={editor} />
}

export function FichaRepuesto({ rol }: { rol: Rol }) {
  const { id = '' } = useParams()
  const abrir = useAbrirBusqueda()

  if (!/^\d+$/.test(id)) return <Navigate to="/catalogo" replace />

  return (
    <div className="flex flex-col gap-4">
      <Link to="/catalogo" className={`${buttonVariants({ variant: 'ghost' })} self-start`}>
        <ArrowLeft aria-hidden className="size-4" />
        Catálogo
      </Link>
      <Buscador inicial="" onEnviar={(texto) => void abrir(texto)} />
      <FichaCargada id={id} editor={puedeEditar(rol)} />
    </div>
  )
}
