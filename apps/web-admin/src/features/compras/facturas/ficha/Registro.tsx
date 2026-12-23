import { cantidad } from '@/features/catalogo/formato'
import { registrarCompra } from '@/features/compras/facturas/api'
import { type Compra, nombreDocumento } from '@/features/compras/facturas/tipos'
import type { Ingreso } from '@/features/compras/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { fechaHora } from '@/shared/fecha'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Seccion } from '@/shared/ui/seccion'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

const OPCIONES = { cubre: 'Esta compra lo cubre', pendiente: 'Sigue pendiente' }

function Decision({ ingreso }: { ingreso: Ingreso }) {
  return (
    <fieldset className="rounded-md border px-3 pb-1">
      <legend className="px-1 text-sm font-semibold text-foreground">
        Ingreso de {ingreso.repuesto.nombre}: <span className="dato">{cantidad(ingreso.cantidad)}</span>
      </legend>
      <p className="text-xs text-muted-foreground">
        {fechaHora(ingreso.fecha)} · {ingreso.usuario} · {ingreso.motivo}
      </p>
      <div className="flex flex-wrap gap-x-6">
        {Object.entries(OPCIONES).map(([valor, texto]) => (
          <label key={valor} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input type="radio" name={`ingreso-${ingreso.id}`} value={valor} className="size-4 accent-primary" />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Lo que no se marca no viaja: la API exige una respuesta por cada ingreso. */
function decisiones(formulario: HTMLFormElement, pendientes: Ingreso[]) {
  const datos = new FormData(formulario)
  const con = (valor: string) => pendientes.filter((i) => datos.get(`ingreso-${i.id}`) === valor).map((i) => i.id)

  return { regularizar: con('cubre'), dejar_pendientes: con('pendiente') }
}

export function Registro({ compra, pendientes, onHecho }: { compra: Compra; pendientes: Ingreso[]; onHecho: () => void }) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    await registrarCompra(compra.id, decisiones(campos, pendientes), clave)
    avisar('exito', `${nombreDocumento(compra)} registrada: el stock ya está actualizado.`)
    onHecho()
  })

  return (
    <Seccion titulo="Registrar">
      <form
        ref={formulario}
        aria-label="Registrar la compra"
        onSubmit={(e) => void enviar(e)}
        onKeyDown={enterAlSiguiente}
        noValidate
        className="flex flex-col gap-3 p-4"
      >
        <p className="text-sm text-muted-foreground">Al registrar entra el stock y se actualiza el costo. Después solo se puede anular.</p>
        {pendientes.length > 0 && (
          <p className="text-sm font-medium text-foreground">
            Estos repuestos tienen mercadería que entró sin factura. Indica una por una si esta compra la cubre.
          </p>
        )}
        {pendientes.map((ingreso) => (
          <Decision key={ingreso.id} ingreso={ingreso} />
        ))}
        {general && (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
            {errores.regularizar ?? general}
          </p>
        )}
        <Button type="submit" disabled={enviando} className="self-start">
          {enviando ? 'Registrando…' : 'Registrar compra'}
        </Button>
      </form>
    </Seccion>
  )
}
