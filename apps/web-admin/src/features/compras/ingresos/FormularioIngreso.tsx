import { type KeyboardEvent, useState } from 'react'
import { aDecimal, cantidad } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { registrarIngreso } from '@/features/compras/api'
import { ErrorApi, nuevaClave } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { Seccion } from '@/shared/ui/seccion'
import { useEnvio } from '@/shared/useEnvio'

interface Props {
  repuesto: Repuesto
  onIngresado: () => void
  onCancelar: () => void
}

/** Sin respuesta no se sabe si llegó: hay que decir que reintentar es seguro. */
const sinConfirmar = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 0
    ? new ErrorApi(0, `${error.message} Reintenta desde este formulario: no se duplicará.`)
    : error

/** El Enter del lector nunca confirma: pasa al campo siguiente, y el último, al botón. */
function alSiguiente(evento: KeyboardEvent<HTMLFormElement>) {
  if (evento.key !== 'Enter' || !(evento.target instanceof HTMLInputElement)) return

  evento.preventDefault()
  const paradas = [...evento.currentTarget.querySelectorAll<HTMLElement>('input, button[type=submit]')]
  paradas[paradas.indexOf(evento.target) + 1]?.focus()
}

function useIngreso({ repuesto, onIngresado }: Props) {
  const avisar = useAvisar()
  // Una clave por formulario: reintentar desde él no duplica el ingreso.
  const [clave] = useState(nuevaClave)

  return useEnvio(async (campos) => {
    const datos = new FormData(campos)
    const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
    try {
      await registrarIngreso(repuesto.id, { cantidad: aDecimal(texto('cantidad')), motivo: texto('motivo') }, clave)
    } catch (error) {
      throw sinConfirmar(error)
    }
    avisar('exito', 'Ingresó al stock. Queda por regularizar con la factura.')
    onIngresado()
  })
}

/** «Stock: 4 → 9», para ver el error antes de guardarlo. */
function comoQueda(stock: string, escrito: string) {
  const unidades = Number(aDecimal(escrito.trim()))

  return unidades > 0 ? `Stock: ${cantidad(stock)} → ${cantidad((Number(stock) + unidades).toFixed(3))}` : undefined
}

export function FormularioIngreso(props: Props) {
  const { formulario, enviar, enviando, errores, general } = useIngreso(props)
  const [unidades, setUnidades] = useState('')

  return (
    <Seccion titulo="Ingreso rápido">
      <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={alSiguiente} noValidate className="grid gap-4 p-4 md:grid-cols-[12rem_1fr]">
        <Campo
          name="cantidad"
          etiqueta="Cantidad que llegó"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          className="dato"
          value={unidades}
          onChange={(e) => setUnidades(e.target.value)}
          ayuda={comoQueda(props.repuesto.stock_actual, unidades)}
          error={errores.cantidad}
        />
        <Campo name="motivo" etiqueta="Motivo" placeholder="Llegó hoy, falta la factura" maxLength={200} autoComplete="off" error={errores.motivo} />
        {general && (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
            {general}
          </p>
        )}
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <Button type="submit" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar al stock'}
          </Button>
          <Button type="button" variant="outline" onClick={props.onCancelar}>
            Cancelar
          </Button>
        </div>
      </form>
    </Seccion>
  )
}
