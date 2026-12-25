import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { cerrarCaja } from '@/features/caja/api'
import { aDecimal, dinero } from '@/features/catalogo/formato'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

const MONTO = /^\d{1,7}(\.\d{1,2})?$/

function useCierre(cajaId: number) {
  const [contado, setContado] = useState('')
  const [observacion, setObservacion] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [falta, setFalta] = useState(false)
  const avisar = useAvisar()
  const navegar = useNavigate()
  const monto = aDecimal(contado.trim())
  const envio = useEnvioUnico(async (_, clave) => {
    await cerrarCaja(cajaId, { monto_contado: monto, observacion: observacion.trim() }, clave)
    avisar('exito', 'Caja cerrada.')
    navegar(`/caja/${cajaId}`)
  })

  /** El primer paso no escribe nada: solo pide confirmar lo contado. */
  function enviar(evento: FormEvent<HTMLFormElement>) {
    if (confirmando) return void envio.enviar(evento)
    evento.preventDefault()
    setFalta(!MONTO.test(monto))
    setConfirmando(MONTO.test(monto))
  }

  return { ...envio, enviar, monto, contado, setContado, observacion, setObservacion, confirmando, setConfirmando, falta }
}

export function FormularioCierre({ cajaId, onCancelar }: { cajaId: number; onCancelar: () => void }) {
  const { formulario, enviar, enviando, errores, general, monto, contado, setContado, observacion, setObservacion, confirmando, setConfirmando, falta } =
    useCierre(cajaId)

  return (
    <form ref={formulario} onSubmit={enviar} onKeyDown={enterAlSiguiente} noValidate className="flex flex-col gap-4 p-4">
      {confirmando ? (
        <p ref={(nodo) => nodo?.focus()} tabIndex={-1} className="text-sm text-foreground">
          {`Vas a cerrar con ${dinero(monto)} contados. Después no se puede reabrir ni anotar nada más.`}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
          <Campo
            etiqueta="Efectivo contado (S/)"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            className="dato"
            value={contado}
            onChange={(e) => setContado(e.target.value)}
            error={falta ? 'Escribe el efectivo que contaste.' : errores.monto_contado}
          />
          <Campo etiqueta="Observación (opcional)" maxLength={500} autoComplete="off" value={observacion} onChange={(e) => setObservacion(e.target.value)} />
        </div>
      )}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {confirmando ? (
          <>
            <Button type="button" variant="outline" onClick={() => setConfirmando(false)}>
              Corregir
            </Button>
            <Button key="confirmar" type="submit" disabled={enviando}>
              {enviando ? 'Cerrando…' : 'Sí, cerrar la caja'}
            </Button>
          </>
        ) : (
          <>
            <Button key="revisar" type="submit">
              Revisar cierre
            </Button>
            <Button type="button" variant="outline" onClick={onCancelar}>
              Cancelar
            </Button>
          </>
        )}
      </div>
    </form>
  )
}
