import { Banknote, Equal } from 'lucide-react'
import { dinero } from '@/features/catalogo/formato'
import { soles } from '@/features/venta/cuenta'
import { type Medio, MEDIOS } from '@/features/venta/tipos'
import { type DatosCobro, useCobro } from '@/features/venta/useCobro'
import { cn } from '@/shared/cn'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

function Cifra({ nombre, valor, clase }: { nombre: string; valor: string; clase?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted-foreground">{nombre}</dt>
      <dd className={cn('dato font-semibold text-foreground', clase)}>{valor}</dd>
    </div>
  )
}

function Resumen({ total, reparto }: { total: number; reparto: ReturnType<typeof useCobro>['reparto'] }) {
  const monto = (enCentimos: number) => dinero(soles(enCentimos))

  return (
    <dl aria-live="polite" className="flex flex-col gap-1">
      <Cifra nombre="Total" valor={monto(total)} clase="text-2xl" />
      {reparto.redondeo > 0 && (
        <>
          <Cifra nombre="Redondeo a favor" valor={`−${monto(reparto.redondeo)}`} />
          <Cifra nombre="A pagar" valor={monto(reparto.aPagar)} />
        </>
      )}
      {reparto.pagos.length > 0 && reparto.falta > 0 && <Cifra nombre="Falta" valor={monto(reparto.falta)} clase="text-destructive" />}
      {reparto.vuelto > 0 && <Cifra nombre="Vuelto" valor={monto(reparto.vuelto)} clase="text-2xl text-success" />}
    </dl>
  )
}

export function Cobro(datos: DatosCobro) {
  const { formulario, enviar, enviando, general, errores, escritos, escribir, completar, reparto, problema } = useCobro(datos)
  // El comprobante también puede rechazar el cobro: por el comprador o por la configuración.
  const alerta = problema ?? errores.pagos ?? errores.cliente_id ?? errores.comprobante ?? general

  return (
    <form ref={formulario} onSubmit={enviar} onKeyDown={enterAlSiguiente} noValidate className="flex flex-col gap-4 p-4">
      <Resumen total={datos.total} reparto={reparto} />
      <p className="text-sm text-muted-foreground">El botón «=» pone en ese medio lo que falta.</p>
      {(Object.entries(MEDIOS) as [Medio, string][]).map(([medio, nombre]) => (
        <div key={medio} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Campo
              name={medio}
              etiqueta={medio === 'efectivo' ? 'Recibe en efectivo (S/)' : `${nombre} (S/)`}
              inputMode="decimal"
              autoComplete="off"
              className="dato"
              value={escritos[medio]}
              onChange={(e) => escribir(medio, e.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="size-11 px-0"
            aria-label={`Poner el resto en ${nombre}`}
            title="Poner el resto"
            onClick={() => completar(medio)}
          >
            <Equal aria-hidden className="size-4" />
          </Button>
        </div>
      ))}
      {alerta && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {alerta}
        </p>
      )}
      <Button type="submit" disabled={enviando}>
        <Banknote aria-hidden className="size-4" />
        {enviando ? 'Cobrando…' : `Cobrar ${dinero(soles(reparto.aPagar))}`}
      </Button>
    </form>
  )
}
