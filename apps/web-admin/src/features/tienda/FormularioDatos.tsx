import { useState } from 'react'
import { guardarTienda } from '@/features/tienda/api'
import type { DatosTienda } from '@/features/tienda/tipos'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvio } from '@/shared/useEnvio'

const CAMPOS = [
  { nombre: 'ruc', etiqueta: 'RUC', largo: 11, numerico: true },
  { nombre: 'razon_social', etiqueta: 'Razón social', largo: 160 },
  { nombre: 'nombre_comercial', etiqueta: 'Nombre comercial', largo: 120 },
  { nombre: 'direccion_fiscal', etiqueta: 'Dirección fiscal', largo: 200 },
  { nombre: 'ubigeo', etiqueta: 'Ubigeo', largo: 6, numerico: true, ayuda: 'Código de 6 dígitos del distrito, como figura en la ficha RUC.' },
] as const

function leer(formulario: HTMLFormElement): DatosTienda {
  const datos = new FormData(formulario)

  return Object.fromEntries(CAMPOS.map(({ nombre }) => [nombre, String(datos.get(nombre) ?? '').trim()])) as unknown as DatosTienda
}

export function FormularioDatos({ inicial }: { inicial: DatosTienda | null }) {
  const [cargados, setCargados] = useState(inicial !== null)
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    await guardarTienda(leer(campos))
    setCargados(true)
    avisar('exito', 'Datos de la tienda guardados.')
  })

  return (
    <form
      ref={formulario}
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-labelledby="titulo-emisor"
      className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2"
    >
      <h2 id="titulo-emisor" className="border-b pb-3 font-semibold text-foreground md:col-span-2">
        Datos del emisor
      </h2>
      {!cargados && (
        <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning md:col-span-2">
          Aún no están cargados: sin ellos no se puede emitir.
        </p>
      )}
      {CAMPOS.map((campo) => (
        <Campo
          key={campo.nombre}
          name={campo.nombre}
          etiqueta={campo.etiqueta}
          defaultValue={inicial?.[campo.nombre]}
          maxLength={campo.largo}
          inputMode={'numerico' in campo ? 'numeric' : 'text'}
          autoComplete="off"
          className={'numerico' in campo ? 'dato' : undefined}
          ayuda={'ayuda' in campo ? campo.ayuda : undefined}
          error={errores[campo.nombre]}
        />
      ))}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
          {general}
        </p>
      )}
      <div className="border-t pt-4 md:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar datos'}
        </Button>
      </div>
    </form>
  )
}
