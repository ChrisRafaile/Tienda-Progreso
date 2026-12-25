import { dinero } from '@/features/catalogo/formato'
import { soles } from '@/features/venta/cuenta'
import { CamposDevolucion } from '@/features/venta/historial/CamposDevolucion'
import { MedioDevolucion } from '@/features/venta/historial/MedioDevolucion'
import type { Venta } from '@/features/venta/historial/tipos'
import { useDevolucion } from '@/features/venta/historial/useDevolucion'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

interface Props {
  venta: Venta
  onHecho: () => void
  onCancelar: () => void
}

/** Qué se devuelve, cómo y por qué. */
export function FormularioNota({ venta, onHecho, onCancelar }: Props) {
  const { formulario, enviar, enviando, errores, general, escritos, setEscritos, medio, setMedio, anula, aDevolver } = useDevolucion(venta, onHecho)

  return (
    <form
      ref={formulario}
      aria-label="Nota de crédito"
      onSubmit={(e) => void enviar(e)}
      onKeyDown={enterAlSiguiente}
      noValidate
      className="flex max-w-xl flex-col gap-3 rounded-lg border bg-surface p-4"
    >
      <CamposDevolucion lineas={venta.lineas} escritos={escritos} onEscribir={setEscritos} errores={errores} />
      <MedioDevolucion anula={anula} medio={medio} onElegir={setMedio} error={errores.devolucion_medio} />
      <Campo name="motivo" etiqueta="Motivo" maxLength={200} autoComplete="off" ayuda="Va escrito en la nota que recibe SUNAT." error={errores.motivo} />
      {aDevolver > 0 && (
        <p role="status" aria-label="A devolver" className="dato text-xl font-semibold text-foreground">
          Se devuelve {dinero(soles(aDevolver))}
        </p>
      )}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Emitiendo…' : 'Confirmar devolución'}
        </Button>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
