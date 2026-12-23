import { Link } from 'react-router'
import { ROLES, type Usuario } from '@/features/acceso/tipos'
import { buttonVariants } from '@/shared/ui/button'

export function PantallaInicio({ usuario }: { usuario: Usuario }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">Hola, {usuario.nombre}</h1>
      <p className="text-muted-foreground">
        Ingresaste como {ROLES[usuario.rol].toLowerCase()}. Ventas e inventario todavía no están disponibles.
      </p>
      <Link to="/catalogo" className={buttonVariants()}>
        Ver el catálogo
      </Link>
      {usuario.rol === 'admin' && (
        <Link to="/usuarios" className={buttonVariants({ variant: 'outline' })}>
          Gestionar usuarios
        </Link>
      )}
    </div>
  )
}
