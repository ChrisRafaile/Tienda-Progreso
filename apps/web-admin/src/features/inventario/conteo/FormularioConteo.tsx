import { aDecimal, cantidad } from '@/features/catalogo/formato'
import { registrarConteo } from '@/features/inventario/conteo/api'
import type { FichaConteo } from '@/features/inventario/conteo/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  ficha: FichaConteo
  onContado: () => void
  onCerrar: () => void
}

function useConteo({ ficha, onContado }: Props) {
  const avisar = useAvisar()
  const { id, nombre } = ficha.repuesto

  return useEnvioUnico(async (campos, clave) => {
    const datos = new FormData(campos)
    const texto = (campo: string) => aDecimal(String(datos.get(campo) ?? '').trim())
    const costo = texto('costo_unitario')
    await registrarConteo(id, { cantidad: texto('cantidad'), ...(costo && { costo_unitario: costo }) }, clave)
    avisar('exito', `Contado: ${nombre}, ${cantidad(texto('cantidad'))}.`)
    onContado()
  })
}

export function FormularioConteo(props: Props) {
  const { formulario, enviar, enviando, errores, general } = useConteo(props)
  const { stock_actual: stock, sin_factura: sinFactura, pide_costo: pideCosto } = props.ficha

  return (
    <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        En el sistema: <span className="dato font-semibold text-foreground">{cantidad(stock)}</span>
      </p>
      {Number(sinFactura) > 0 && (
        <p className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-foreground">
          {`Incluye en tu conteo las ${cantidad(sinFactura)} que entraron sin factura.`}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Campo name="cantidad" etiqueta="Cantidad en anaquel" inputMode="decimal" autoComplete="off" autoFocus className="dato" error={errores.cantidad} />
        {pideCosto && (
          <Campo name="costo_unitario" etiqueta="Costo unitario sin IGV (S/), opcional" inputMode="decimal" autoComplete="off" className="dato" error={errores.costo_unitario} />
        )}
      </div>
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar conteo'}
        </Button>
        <Button type="button" variant="outline" onClick={props.onCerrar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
