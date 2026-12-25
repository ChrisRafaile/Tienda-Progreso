import { Cifras } from '@/features/caja/Cifras'
import { type Caja, MEDIOS } from '@/features/caja/tipos'
import { dinero } from '@/features/catalogo/formato'
import { Seccion } from '@/shared/ui/seccion'

export function OtrosMedios({ caja }: { caja: Caja }) {
  const medios = Object.entries(MEDIOS) as [keyof typeof MEDIOS, string][]
  const devueltos = medios
    .filter(([medio]) => Number(caja.devuelto_otros[medio]) > 0)
    .map(([medio, nombre]) => `${nombre} ${dinero(caja.devuelto_otros[medio])}`)

  return (
    <Seccion titulo="Cobrado sin efectivo">
      <Cifras importes={medios.map(([medio, nombre]) => [nombre, caja.otros_medios[medio]])} />
      {devueltos.length > 0 && (
        <p className="border-t px-4 py-2.5 text-sm text-warning">Devuelto por nota de crédito: {devueltos.join(', ')}.</p>
      )}
      <p className="border-t px-4 py-2.5 text-sm text-muted-foreground">Coteja cada total con la app o el banco.</p>
    </Seccion>
  )
}
