import { Route, Routes } from 'react-router'
import { PantallaProveedor } from '@/features/compras/proveedores/PantallaProveedor'
import { PantallaProveedores } from '@/features/compras/proveedores/PantallaProveedores'

export function RutasProveedores() {
  return (
    <Routes>
      <Route index element={<PantallaProveedores />} />
      <Route path="nuevo" element={<PantallaProveedor />} />
      <Route path=":id" element={<PantallaProveedor />} />
    </Routes>
  )
}
