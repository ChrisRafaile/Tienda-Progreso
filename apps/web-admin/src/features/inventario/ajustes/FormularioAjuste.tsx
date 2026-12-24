import { useState } from 'react'
import { aDecimal, cantidad } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { registrarAjuste } from '@/features/inventario/ajustes/api'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo, Selector } from '@/shared/ui/campo'
import { Seccion } from '@/shared/ui/seccion'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  repuesto: Repuesto
  onAjustado: () => void
  onCancelar: () => void
}

function useAjuste({ repuesto, onAjustado }: Props) {
  const avisar = useAvisar()

  return useEnvioUnico(async (campos, clave) => {
    const datos = new FormData(campos)
    const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
    const ajuste = { sentido: texto('sentido'), cantidad: aDecimal(texto('cantidad')), motivo: texto('motivo') }
    const { stock_actual } = await registrarAjuste(repuesto.id, ajuste, clave)
    avisar('exito', `Ajuste guardado. Stock: ${cantidad(stock_actual)}.`)
    onAjustado()
  })
}

/** «Stock: 4 → 2.5», para ver el error antes de guardarlo. */
function comoQueda(stock: string, sentido: string, escrito: string) {
  const unidades = Number(aDecimal(escrito.trim()))
  if (!sentido || !(unidades > 0)) return undefined
  const queda = Number(stock) + (sentido === 'salida' ? -unidades : unidades)

  return queda < 0 ? `No alcanza: hay ${cantidad(stock)}.` : `Stock: ${cantidad(stock)} → ${cantidad(queda.toFixed(3))}`
}

export function FormularioAjuste(props: Props) {
  const { formulario, enviar, enviando, errores, general } = useAjuste(props)
  const [sentido, setSentido] = useState('')
  const [unidades, setUnidades] = useState('')

  return (
    <Seccion titulo="Ajuste de stock">
      <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="grid gap-4 p-4 md:grid-cols-[14rem_10rem_1fr]">
        {/* Sin valor de partida: equivocarse de sentido descuadra el doble. */}
        <Selector name="sentido" etiqueta="Qué pasó" autoFocus value={sentido} onChange={(e) => setSentido(e.target.value)} error={errores.sentido}>
          <option value="">Elige entrada o salida</option>
          <option value="entrada">Entrada: hay más</option>
          <option value="salida">Salida: hay menos</option>
        </Selector>
        <Campo
          name="cantidad"
          etiqueta="Cantidad"
          inputMode="decimal"
          autoComplete="off"
          className="dato"
          value={unidades}
          onChange={(e) => setUnidades(e.target.value)}
          ayuda={errores.cantidad ? undefined : comoQueda(props.repuesto.stock_actual, sentido, unidades)}
          error={errores.cantidad}
        />
        <Campo name="motivo" etiqueta="Motivo" placeholder="Se rompió, se perdió, apareció…" maxLength={200} autoComplete="off" error={errores.motivo} />
        {general && (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-3">
            {general}
          </p>
        )}
        <div className="flex flex-wrap gap-2 md:col-span-3">
          <Button type="submit" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Guardar ajuste'}
          </Button>
          <Button type="button" variant="outline" onClick={props.onCancelar}>
            Cancelar
          </Button>
        </div>
      </form>
    </Seccion>
  )
}
