import { CircleCheck, CircleSlash, Pencil } from 'lucide-react'
import { ROLES, type Usuario } from '@/features/acceso/tipos'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** En móvil cada fila pasa a tarjeta; la cabecera queda solo para lectores de pantalla. */
const TABLA = 'w-full text-left text-sm max-sm:block'
const FILA = 'border-t max-sm:first:border-t-0 max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:py-2'
/** Densas en escritorio (36 px); con dedo, controles de 44 px. */
const CELDA = 'px-3 py-1 sm:h-12 lg:h-9 lg:py-0'

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-surface">
      <table className={TABLA}>
        <thead className="max-sm:sr-only">
          <tr>
            {['Nombre', 'Usuario', 'Rol', 'Estado', 'Acciones'].map((titulo) => (
              <th key={titulo} scope="col" className="px-3 py-2 font-semibold text-muted-foreground">
                {titulo === 'Acciones' ? <span className="sr-only">{titulo}</span> : titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-sm:block">{children}</tbody>
      </table>
    </div>
  )
}

export function TablaCargando() {
  return (
    <div aria-busy="true" aria-label="Cargando usuarios">
      <Marco>
        {[1, 2, 3].map((fila) => (
          <tr key={fila} className={FILA}>
            {['w-32', 'w-20', 'w-24', 'w-16', 'w-11'].map((ancho, i) => (
              <td key={i} className={CELDA}>
                <Skeleton className={ancho} />
              </td>
            ))}
          </tr>
        ))}
      </Marco>
    </div>
  )
}

export function TablaUsuarios({ usuarios, onEditar }: { usuarios: Usuario[]; onEditar: (u: Usuario) => void }) {
  return (
    <Marco>
      {usuarios.map((u) => {
        const Icono = u.activo ? CircleCheck : CircleSlash
        return (
          <tr key={u.id} className={FILA}>
            <td className={`${CELDA} font-semibold`}>{u.nombre}</td>
            <td className={`${CELDA} dato max-sm:col-start-1`}>{u.usuario}</td>
            <td className={`${CELDA} max-sm:col-start-1`}>{ROLES[u.rol]}</td>
            <td className={`${CELDA} max-sm:col-start-1`}>
              <span className={`flex items-center gap-1 ${u.activo ? 'text-success' : 'text-muted-foreground'}`}>
                <Icono aria-hidden className="size-4" />
                {u.activo ? 'Activo' : 'De baja'}
              </span>
            </td>
            <td className={`${CELDA} text-right max-sm:col-start-2 max-sm:row-start-1 max-sm:row-span-4`}>
              <Button variant="ghost" className="lg:min-h-8" aria-label={`Editar ${u.nombre}`} onClick={() => onEditar(u)}>
                <Pencil aria-hidden className="size-4" />
                <span className="max-sm:hidden">Editar</span>
              </Button>
            </td>
          </tr>
        )
      })}
    </Marco>
  )
}
