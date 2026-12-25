import { Route, Routes } from 'react-router'
import { DetalleVenta } from '@/features/venta/historial/DetalleVenta'
import { PantallaHistorial } from '@/features/venta/historial/PantallaHistorial'

export function RutasVentas({ esAdmin }: { esAdmin: boolean }) {
  return (
    <Routes>
      <Route index element={<PantallaHistorial esAdmin={esAdmin} />} />
      <Route path=":id" element={<DetalleVenta esAdmin={esAdmin} />} />
    </Routes>
  )
}
