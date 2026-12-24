import { ArrowLeft, Pencil } from 'lucide-react'
import { type ReactNode, useCallback } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { pedirRepuesto } from '@/features/catalogo/api'
import { Buscador } from '@/shared/ui/buscador'
import { Compatibilidad } from '@/features/catalogo/compatibilidad/Compatibilidad'
import { Equivalencias } from '@/features/catalogo/equivalencias/Equivalencias'
import { Precio } from '@/features/catalogo/Etiquetas'
import { DeBaja } from '@/shared/ui/de-baja'
import { cantidad, dinero } from '@/features/catalogo/formato'
import { useAbrirBusqueda } from '@/features/catalogo/navegacion'
import { IngresoRapido } from '@/features/compras/ingresos/IngresoRapido'
import { HistorialCostos } from '@/features/compras/costos/HistorialCostos'
import { puedeComprar, puedeIngresar } from '@/features/compras/tipos'
import { AjusteStock } from '@/features/inventario/ajustes/AjusteStock'
import { Kardex } from '@/features/inventario/kardex/Kardex'
import { puedeVerKardex } from '@/features/inventario/kardex/tipos'
import { AvisoMinimo } from '@/features/inventario/minimo/AvisoMinimo'
import { puedeEditar, type Repuesto, TIPOS_CODIGO, UNIDADES } from '@/features/catalogo/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const REJILLA = 'grid grid-cols-2 divide-y rounded-lg border bg-surface sm:grid-cols-3'

function Dato({ nombre, mono, children }: { nombre: string; mono?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-r p-4">
      <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{nombre}</dt>
      <dd className={mono ? 'dato text-sm font-medium break-words text-foreground' : 'text-sm font-medium break-words text-foreground'}>
        {children}
      </dd>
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
    <Seccion titulo="Códigos">
      {codigos.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Sin códigos registrados.</p>
      ) : (
        <ul className="divide-y text-sm">
          {codigos.map((c) => (
            <li key={`${c.tipo}-${c.codigo}`} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-28 shrink-0 text-muted-foreground">{TIPOS_CODIGO[c.tipo]}</span>
              <span className="dato font-medium break-all text-foreground">{c.codigo}</span>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  )
}

type PropsFicha = { repuesto: Repuesto; rol: Rol; onCambio: () => void }

/** Lo que mueve el stock desde la ficha es solo del admin. Abierto, el formulario ocupa la fila. */
function AccionesStock({ repuesto, rol, onCambio }: PropsFicha) {
  if (!puedeIngresar(rol)) return null

  return (
    <div className="flex flex-wrap items-start gap-2 [&>section]:w-full">
      {repuesto.activo && <IngresoRapido repuesto={repuesto} onIngresado={onCambio} />}
      <AjusteStock repuesto={repuesto} onAjustado={onCambio} />
    </div>
  )
}

function Ficha({ repuesto, rol, onCambio }: PropsFicha) {
  const editor = puedeEditar(rol)

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{repuesto.nombre}</h1>
        {!repuesto.activo && <DeBaja />}
        {editor && (
          <Link to={`/catalogo/${repuesto.id}/editar`} className={`${buttonVariants()} ml-auto`}>
            <Pencil aria-hidden className="size-4" />
            Editar
          </Link>
        )}
      </div>
      <AvisoMinimo repuesto={repuesto} rol={rol} />
      <AccionesStock repuesto={repuesto} rol={rol} onCambio={onCambio} />
      <Datos repuesto={repuesto} />
      <Codigos codigos={repuesto.codigos} />
      <Equivalencias key={repuesto.id} repuesto={repuesto} editor={editor} />
      <Compatibilidad key={`autos-${repuesto.id}`} repuestoId={repuesto.id} editor={editor} />
      {/* La API solo manda el costo a quien puede verlo. */}
      {repuesto.costo_promedio !== undefined && (
        <HistorialCostos key={`costos-${repuesto.id}`} repuestoId={repuesto.id} comprador={puedeComprar(rol)} />
      )}
      {puedeVerKardex(rol) && <Kardex key={`kardex-${repuesto.id}`} repuestoId={repuesto.id} stock={repuesto.stock_actual} />}
      {repuesto.descripcion && (
        <section aria-label="Descripción" className="rounded-lg border bg-surface p-4 text-sm whitespace-pre-line text-foreground">
          {repuesto.descripcion}
        </section>
      )}
    </>
  )
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando repuesto" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-64" />
      <div className={REJILLA}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <div key={n} className="flex flex-col gap-1.5 border-r p-4">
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

function FichaCargada({ id, rol }: { id: string; rol: Rol }) {
  const consultar = useCallback(() => pedirRepuesto(id), [id])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (error) return <EstadoError mensaje={mensajeFicha(error)} reintentar={recargar} />
  // Al releer el mismo repuesto se deja a la vista; el de otro, no.
  if (!datos || (cargando && String(datos.repuesto.id) !== id)) return <Cargando />

  return <Ficha key={datos.repuesto.id} repuesto={datos.repuesto} rol={rol} onCambio={recargar} />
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
      <Buscador etiqueta="Buscar repuesto" pista="Nombre, SKU o código" inicial="" onEnviar={(texto) => void abrir(texto)} />
      <FichaCargada id={id} rol={rol} />
    </div>
  )
}
