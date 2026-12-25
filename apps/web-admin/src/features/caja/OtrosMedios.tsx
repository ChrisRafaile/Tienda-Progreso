import { Cifras } from '@/features/caja/Cifras'
import { type Caja, MEDIOS } from '@/features/caja/tipos'
import { Seccion } from '@/shared/ui/seccion'

export function OtrosMedios({ caja }: { caja: Caja }) {
  const medios = Object.entries(MEDIOS) as [keyof typeof MEDIOS, string][]

  return (
    <Seccion titulo="Cobrado sin efectivo">
      <Cifras importes={medios.map(([medio, nombre]) => [nombre, caja.otros_medios[medio]])} />
      <p className="border-t px-4 py-2.5 text-sm text-muted-foreground">Coteja cada total con la app o el banco.</p>
    </Seccion>
  )
}
