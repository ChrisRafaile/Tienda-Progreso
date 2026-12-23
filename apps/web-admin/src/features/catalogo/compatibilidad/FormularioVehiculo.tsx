import { useId, useState } from 'react'
import { agregarCompatibilidad, listarVehiculos } from '@/features/catalogo/api'
import { unicos } from '@/features/catalogo/formato'
import type { DatosCompatibilidad } from '@/features/catalogo/tipos'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useConsulta } from '@/shared/useConsulta'
import { useEnvio } from '@/shared/useEnvio'

function leerVehiculo(formulario: HTMLFormElement): DatosCompatibilidad {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()

  return {
    marca: texto('marca'),
    modelo: texto('modelo'),
    motor: texto('motor') || null,
    anio_desde: texto('anio_desde'),
    anio_hasta: texto('anio_hasta') || null,
    nota: texto('nota') || null,
  }
}

function Sugerencias({ id, valores }: { id: string; valores: string[] }) {
  return (
    <datalist id={id}>
      {unicos(valores).map((valor) => (
        <option key={valor} value={valor} />
      ))}
    </datalist>
  )
}

export function FormularioVehiculo({ repuestoId, onAgregado }: { repuestoId: number; onAgregado: () => void }) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    await agregarCompatibilidad(repuestoId, leerVehiculo(campos))
    avisar('exito', 'Vehículo agregado.')
    // Listo para el siguiente: un repuesto suele servir a varios autos.
    campos.reset()
    campos.querySelector('input')?.focus()
    onAgregado()
  })
  // Sugerencias de lo ya escrito; si no llegan, se escribe a mano.
  const vehiculos = useConsulta(listarVehiculos).datos?.vehiculos ?? []
  const [marca, setMarca] = useState('')
  const listas = useId()
  const deLaMarca = vehiculos.filter((v) => !marca || v.marca.toLowerCase() === marca.trim().toLowerCase())
  const comunes = { autoComplete: 'off', maxLength: 60 }

  return (
    <form
      ref={formulario}
      aria-label="Añadir vehículo compatible"
      onSubmit={(e) => void enviar(e)}
      onReset={() => setMarca('')}
      noValidate
      className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <Campo {...comunes} etiqueta="Marca del vehículo" name="marca" list={`${listas}-marcas`} autoFocus onChange={(e) => setMarca(e.target.value)} error={errores.marca} />
      <Campo {...comunes} etiqueta="Modelo" name="modelo" list={`${listas}-modelos`} error={errores.modelo} />
      <Campo {...comunes} etiqueta="Motor" name="motor" ayuda="Vacío: cualquier motor." error={errores.motor} />
      <Campo etiqueta="Año desde" name="anio_desde" inputMode="numeric" maxLength={4} error={errores.anio_desde} />
      <Campo etiqueta="Año hasta" name="anio_hasta" inputMode="numeric" maxLength={4} ayuda="Vacío: sigue vigente." error={errores.anio_hasta} />
      <Campo etiqueta="Nota" name="nota" maxLength={200} autoComplete="off" error={errores.nota} />
      <Sugerencias id={`${listas}-marcas`} valores={vehiculos.map((v) => v.marca)} />
      <Sugerencias id={`${listas}-modelos`} valores={deLaMarca.map((v) => v.modelo)} />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive sm:col-span-2 lg:col-span-3">
          {errores.vehiculo ?? general}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={enviando} className="justify-self-start">
        {enviando ? 'Agregando…' : 'Agregar'}
      </Button>
    </form>
  )
}
