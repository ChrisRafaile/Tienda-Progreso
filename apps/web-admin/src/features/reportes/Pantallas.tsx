import { Navigate, Route, Routes } from 'react-router'
import { PantallaMargen } from '@/features/reportes/PantallaMargen'
import { PantallaReportes } from '@/features/reportes/PantallaReportes'

export function Pantallas() {
  return (
    <Routes>
      <Route index element={<PantallaReportes />} />
      <Route path="margen" element={<PantallaMargen />} />
      <Route path="*" element={<Navigate to="/reportes" replace />} />
    </Routes>
  )
}
