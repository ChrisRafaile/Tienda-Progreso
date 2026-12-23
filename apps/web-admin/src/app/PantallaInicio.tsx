import { Link } from 'react-router'
import { ROLES, type Usuario } from '@/features/acceso/tipos'

export function PantallaInicio({ usuario }: { usuario: Usuario }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">Hola, {usuario.nombre}</h1>
      <p className="text-muted-foreground">
        Ingresaste como {ROLES[usuario.rol].toLowerCase()}. Ventas, catálogo e inventario todavía no están disponibles.
      </p>
      {usuario.rol === 'admin' && (
        <Link to="/usuarios" className="inline-flex min-h-11 items-center rounded-md border border-input bg-surface px-4 text-sm hover:bg-elevated">
          Gestionar usuarios
        </Link>
      )}
    </div>
  )
}
