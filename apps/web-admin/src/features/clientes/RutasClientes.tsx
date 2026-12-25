import { Navigate, Route, Routes } from 'react-router'
import { PantallaCliente } from '@/features/clientes/PantallaCliente'
import { PantallaClientes } from '@/features/clientes/PantallaClientes'

export function RutasClientes({ editable }: { editable: boolean }) {
  return (
    <Routes>
      <Route index element={<PantallaClientes editable={editable} />} />
      {editable && <Route path="nuevo" element={<PantallaCliente />} />}
      {editable && <Route path=":id" element={<PantallaCliente />} />}
      <Route path="*" element={<Navigate to="/clientes" replace />} />
    </Routes>
  )
}
