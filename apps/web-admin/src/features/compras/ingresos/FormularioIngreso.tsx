import { useState } from 'react'
import { aDecimal, cantidad } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { registrarIngreso } from '@/features/compras/api'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { Seccion } from '@/shared/ui/seccion'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  repuesto: Pick<Repuesto, 'id' | 'stock_actual'>
  onIngresado: () => void
  onCancelar: () => void
}

function useIngreso({ repuesto, onIngresado }: Props) {
  const avisar = useAvisar()

  return useEnvioUnico(async (campos, clave) => {
    const datos = new FormData(campos)
    const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
    await registrarIngreso(repuesto.id, { cantidad: aDecimal(texto('cantidad')), motivo: texto('motivo') }, clave)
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
      <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="grid gap-4 p-4 md:grid-cols-[12rem_1fr]">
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
