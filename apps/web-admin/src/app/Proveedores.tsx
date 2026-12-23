import type { ReactNode } from 'react'
import { ProveedorSesion } from '@/features/acceso/sesion'
import { Avisos } from '@/shared/ui/avisos'

export function Proveedores({ children }: { children: ReactNode }) {
  return (
    <Avisos>
      <ProveedorSesion>{children}</ProveedorSesion>
    </Avisos>
  )
}
