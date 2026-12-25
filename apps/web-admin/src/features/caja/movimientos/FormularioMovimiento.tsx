import { registrarMovimiento } from '@/features/caja/api'
import { aDecimal } from '@/features/catalogo/formato'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo, Selector } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  cajaId: number
  onGuardado: () => void
  onCancelar: () => void
}

export function FormularioMovimiento({ cajaId, onGuardado, onCancelar }: Props) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    const datos = new FormData(campos)
    const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
    await registrarMovimiento(cajaId, { tipo: texto('tipo'), monto: aDecimal(texto('monto')), motivo: texto('motivo') }, clave)
    avisar('exito', 'Movimiento anotado.')
    onGuardado()
  })

  return (
    <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="grid gap-4 p-4 md:grid-cols-[10rem_10rem_1fr]">
      <Selector name="tipo" etiqueta="Qué es" defaultValue="egreso" autoFocus error={errores.tipo}>
        <option value="egreso">Egreso</option>
        <option value="ingreso">Ingreso</option>
      </Selector>
      <Campo name="monto" etiqueta="Monto (S/)" inputMode="decimal" autoComplete="off" className="dato" error={errores.monto} />
      <Campo name="motivo" etiqueta="Motivo" placeholder="Pasaje del motorizado" maxLength={200} autoComplete="off" error={errores.motivo} />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-3">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2 md:col-span-3">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar movimiento'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
