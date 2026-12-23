import { Route, Routes } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { PantallaEditor } from '@/features/compras/facturas/editor/PantallaEditor'
import { PantallaCompra } from '@/features/compras/facturas/ficha/PantallaCompra'
import { PantallaCompras } from '@/features/compras/facturas/PantallaCompras'

export function RutasCompras({ rol }: { rol: Rol }) {
  return (
    <Routes>
      <Route index element={<PantallaCompras />} />
      <Route path="nueva" element={<PantallaEditor />} />
      <Route path=":id" element={<PantallaCompra rol={rol} />} />
      <Route path=":id/editar" element={<PantallaEditor />} />
    </Routes>
  )
}
