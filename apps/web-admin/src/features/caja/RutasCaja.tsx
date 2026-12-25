import { Route, Routes } from 'react-router'
import { DetalleCaja } from '@/features/caja/DetalleCaja'
import { PantallaCajas } from '@/features/caja/historial/PantallaCajas'
import { PantallaCaja } from '@/features/caja/PantallaCaja'

export function RutasCaja() {
  return (
    <Routes>
      <Route index element={<PantallaCaja />} />
      <Route path="historial" element={<PantallaCajas />} />
      <Route path=":id" element={<DetalleCaja />} />
    </Routes>
  )
}
