import { Campo } from '@/shared/ui/campo'
import { useTextoDiferido } from '@/shared/useTextoDiferido'

interface Rango {
  desde: string
  hasta: string
}

/** La fecha final es anterior a la inicial: no se pide así. */
export const rangoAlReves = ({ desde, hasta }: Rango) => Boolean(desde && hasta && hasta < desde)

/** Al teclear el año, el campo pasa por 0002, 0020…: esos no se piden. */
const usable = (fecha: string) => fecha === '' || fecha >= '2000'

/** Los dos campos «Desde» y «Hasta», para poner dentro de la rejilla de filtros. */
export function RangoFechas({ desde, hasta, onCambio }: Rango & { onCambio: (cambios: Partial<Rango>) => void }) {
  const inicio = useTextoDiferido(desde, (valor) => usable(valor) && onCambio({ desde: valor }))
  const fin = useTextoDiferido(hasta, (valor) => usable(valor) && onCambio({ hasta: valor }))

  return (
    <>
      <Campo etiqueta="Desde" type="date" className="dato" value={inicio.texto} onChange={(e) => inicio.escribir(e.target.value)} />
      <Campo
        etiqueta="Hasta"
        type="date"
        className="dato"
        value={fin.texto}
        onChange={(e) => fin.escribir(e.target.value)}
        error={rangoAlReves({ desde, hasta }) ? 'Es anterior a la fecha inicial.' : undefined}
      />
    </>
  )
}
