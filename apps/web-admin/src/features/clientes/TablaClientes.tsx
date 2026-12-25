import { Link } from 'react-router'
import { type Cliente, documentoDe } from '@/features/clientes/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Cliente', 'Documento', 'Dirección']

function Fila({ cliente: c, editable }: { cliente: Cliente; editable: boolean }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2 lg:py-1')}>
        {editable ? (
          <Link
            to={`/clientes/${c.id}`}
            data-parada
            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
          >
            {c.nombre}
          </Link>
        ) : (
          <span className="font-semibold text-foreground">{c.nombre}</span>
        )}
      </td>
      <td className={cn(CELDA, 'whitespace-nowrap max-sm:col-span-2')}>
        <span className="text-muted-foreground">{documentoDe(c.tipo_documento).nombre}</span>{' '}
        <span className="dato">{c.numero_documento}</span>
      </td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-span-2 max-sm:text-xs')}>{c.direccion ?? '—'}</td>
    </tr>
  )
}

export function TablaClientes({ clientes, editable }: { clientes: Cliente[]; editable: boolean }) {
  return (
    <Tabla columnas={COLUMNAS}>
      {clientes.map((c) => (
        <Fila key={c.id} cliente={c} editable={editable} />
      ))}
    </Tabla>
  )
}

export function ClientesCargando() {
  return <TablaCargando etiqueta="Cargando clientes" columnas={COLUMNAS} anchos={['w-44', 'w-28', 'w-52']} />
}
