import { Navigate, Route, Routes } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { FichaRepuesto } from '@/features/catalogo/FichaRepuesto'
import { PantallaFormulario } from '@/features/catalogo/formulario/PantallaFormulario'
import { PantallaCatalogo } from '@/features/catalogo/PantallaCatalogo'
import { puedeEditar } from '@/features/catalogo/tipos'

export function RutasCatalogo({ rol }: { rol: Rol }) {
  return (
    <Routes>
      <Route index element={<PantallaCatalogo rol={rol} />} />
      {puedeEditar(rol) && <Route path="nuevo" element={<PantallaFormulario rol={rol} />} />}
      {puedeEditar(rol) && <Route path=":id/editar" element={<PantallaFormulario rol={rol} />} />}
      <Route path=":id" element={<FichaRepuesto rol={rol} />} />
      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  )
}
