import { cantidad } from '@/features/catalogo/formato'
import { anularIngreso } from '@/features/compras/api'
import type { Ingreso } from '@/features/compras/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  ingreso: Ingreso
  onAnulado: () => void
  onCancelar: () => void
}

export function FormularioAnulacion({ ingreso, onAnulado, onCancelar }: Props) {
  const avisar = useAvisar()
  const unidades = cantidad(ingreso.cantidad)
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    await anularIngreso(ingreso.id, String(new FormData(campos).get('motivo') ?? '').trim(), clave)
    avisar('exito', `Ingreso anulado. Se descontaron ${unidades} del stock.`)
    onAnulado()
  })

  return (
    <form
      ref={formulario}
      aria-label={`Anular ingreso de ${ingreso.repuesto.nombre}`}
      onSubmit={(e) => void enviar(e)}
      onKeyDown={enterAlSiguiente}
      noValidate
      className="flex max-w-xl flex-col gap-3"
    >
      <Campo
        name="motivo"
        etiqueta="Motivo de la anulación"
        maxLength={200}
        autoComplete="off"
        autoFocus
        ayuda={`Se descontarán ${unidades} del stock.`}
        error={errores.motivo}
      />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Anulando…' : 'Anular ingreso'}
        </Button>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
