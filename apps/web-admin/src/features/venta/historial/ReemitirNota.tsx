import { RotateCw } from 'lucide-react'
import { reemitirNota } from '@/features/venta/historial/api'
import type { NotaCredito } from '@/features/venta/historial/tipos'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

/** Solo para el admin; la API lo vuelve a comprobar. Emite el documento otra vez, sin mover stock ni dinero. */
export function ReemitirNota({ nota, nombre, onHecho }: { nota: NotaCredito; nombre: string; onHecho: () => void }) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, general } = useEnvioUnico(async (_, clave) => {
    const { nota: nueva } = await reemitirNota(nota.id, clave)
    avisar('exito', `Nota de crédito ${nueva.serie}-${nueva.numero} emitida en lugar de ${nombre}.`)
    onHecho()
  })

  return (
    <form ref={formulario} onSubmit={(e) => void enviar(e)} className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">
        La mercadería y el dinero ya se movieron: solo falta el documento. Corrige antes la causa del rechazo y vuelve a emitirla;
        saldrá con otro número.
      </p>
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={enviando}>
        <RotateCw aria-hidden />
        {enviando ? 'Emitiendo…' : `Volver a emitir ${nombre}`}
      </Button>
    </form>
  )
}
