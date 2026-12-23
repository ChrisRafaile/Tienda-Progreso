import { useId } from 'react'
import { listarVehiculos } from '@/features/catalogo/api'
import type { FiltroAuto, Vehiculo } from '@/features/catalogo/tipos'
import { useTextoDiferido } from '@/features/catalogo/useTextoDiferido'
import { unicos } from '@/features/catalogo/formato'
import { esAnio, hayAuto } from '@/features/catalogo/vehiculo/filtroAuto'
import { mensajeDe } from '@/shared/api'
import { Campo, Selector } from '@/shared/ui/campo'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const REJILLA = 'grid gap-3 rounded-lg border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4'

interface Props {
  auto: FiltroAuto
  onCambio: (cambios: Partial<FiltroAuto>) => void
}

/** Lo elegido sigue en la lista aunque ningún repuesto lo tenga ya. */
const conElegido = (lista: string[], elegido: string) => (elegido && !lista.includes(elegido) ? [elegido, ...lista] : lista)

function Opciones({ valores }: { valores: string[] }) {
  return (
    <>
      <option value="">Cualquiera</option>
      {valores.map((valor) => (
        <option key={valor}>{valor}</option>
      ))}
    </>
  )
}

function Campos({ vehiculos, auto, onCambio }: Props & { vehiculos: Vehiculo[] }) {
  const anio = useTextoDiferido(auto.anio, (valor) => (valor === '' || esAnio(valor)) && onCambio({ anio: valor }))
  const motor = useTextoDiferido(auto.auto_motor, (auto_motor) => onCambio({ auto_motor }))
  const lista = useId()
  const deLaMarca = vehiculos.filter((v) => !auto.auto_marca || v.marca === auto.auto_marca)
  const delModelo = deLaMarca.filter((v) => !auto.auto_modelo || v.modelo === auto.auto_modelo)
  const anioMalo = /\D/.test(anio.texto) || (anio.texto.length === 4 && !esAnio(anio.texto))

  return (
    <form role="search" aria-label="Filtrar por vehículo" onSubmit={(e) => e.preventDefault()} className={REJILLA}>
      <Selector etiqueta="Marca del auto" value={auto.auto_marca} onChange={(e) => onCambio({ auto_marca: e.target.value, auto_modelo: '', auto_motor: '' })}>
        <Opciones valores={conElegido(unicos(vehiculos.map((v) => v.marca)), auto.auto_marca)} />
      </Selector>
      <Selector etiqueta="Modelo del auto" value={auto.auto_modelo} onChange={(e) => onCambio({ auto_modelo: e.target.value, auto_motor: '' })}>
        <Opciones valores={conElegido(unicos(deLaMarca.map((v) => v.modelo)), auto.auto_modelo)} />
      </Selector>
      <Campo
        etiqueta="Año del auto"
        inputMode="numeric"
        maxLength={4}
        value={anio.texto}
        onChange={(e) => anio.escribir(e.target.value)}
        error={anioMalo ? 'Escribe un año entre 1950 y 2100.' : undefined}
      />
      <Campo etiqueta="Motor" list={lista} maxLength={60} autoComplete="off" value={motor.texto} onChange={(e) => motor.escribir(e.target.value)} />
      <datalist id={lista}>
        {unicos(delModelo.map((v) => v.motor)).map((valor) => (
          <option key={valor} value={valor} />
        ))}
      </datalist>
    </form>
  )
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando filtro de vehículo" className={REJILLA}>
      {[1, 2, 3, 4].map((n) => (
        <Skeleton key={n} className="h-11" />
      ))}
    </div>
  )
}

export function FiltroVehiculo(props: Props) {
  const { datos, error, recargar } = useConsulta(listarVehiculos)

  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <Cargando />
  if (datos.vehiculos.length === 0 && !hayAuto(props.auto)) {
    return (
      <p className="rounded-lg border bg-surface p-4 text-sm text-muted-foreground">
        Todavía no hay vehículos registrados. Se agregan desde la ficha de cada repuesto.
      </p>
    )
  }

  return <Campos vehiculos={datos.vehiculos} {...props} />
}
