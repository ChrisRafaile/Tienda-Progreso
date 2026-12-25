import { abrirCaja } from '@/features/caja/api'
import { aDecimal } from '@/features/catalogo/formato'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

export function FormularioApertura({ onAbierta }: { onAbierta: () => void }) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    const monto = String(new FormData(campos).get('monto_inicial') ?? '').trim()
    await abrirCaja(aDecimal(monto), clave)
    avisar('exito', 'Caja abierta.')
    onAbierta()
  })

  return (
    <form ref={formulario} onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="flex w-full max-w-xs flex-col gap-3">
      <Campo
        name="monto_inicial"
        etiqueta="Efectivo con el que abre (S/)"
        inputMode="decimal"
        autoComplete="off"
        className="dato"
        error={errores.monto_inicial}
      />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <Button type="submit" disabled={enviando}>
        {enviando ? 'Abriendo…' : 'Abrir caja'}
      </Button>
    </form>
  )
}
