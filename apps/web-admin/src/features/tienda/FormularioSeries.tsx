import { guardarSeries } from '@/features/tienda/api'
import { type Ambiente, type CambioSeries, CASILLEROS, type Serie, type Series } from '@/features/tienda/tipos'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvio } from '@/shared/useEnvio'

/** Lo editable: los casilleros bloqueados no viajan en el formulario. */
function leer(formulario: HTMLFormElement, ambiente: Ambiente): CambioSeries {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
  const libres = CASILLEROS.filter(({ clave }) => datos.has(`${clave}.serie`)).map(({ clave }) => [
    clave,
    { serie: texto(`${clave}.serie`), ultimo_numero: texto(`${clave}.ultimo_numero`) },
  ])

  return { ambiente, ...Object.fromEntries(libres) }
}

interface PropsCasillero {
  casillero: (typeof CASILLEROS)[number]
  serie: Serie
  errores: Record<string, string>
}

function Casillero({ casillero: { clave, nombre, habitual }, serie, errores }: PropsCasillero) {
  return (
    <fieldset disabled={serie.usada} className="grid grid-cols-[6rem_1fr] content-start gap-x-3 gap-y-1 rounded-md border p-3">
      <legend className="px-1 text-sm font-semibold text-foreground">{nombre}</legend>
      <Campo
        etiqueta="Serie"
        name={`${clave}.serie`}
        defaultValue={serie.serie ?? habitual}
        maxLength={4}
        autoComplete="off"
        className="dato uppercase"
        error={errores[`${clave}.serie`]}
      />
      <Campo
        etiqueta="Último número emitido"
        name={`${clave}.ultimo_numero`}
        defaultValue={serie.ultimo_numero}
        inputMode="numeric"
        maxLength={8}
        autoComplete="off"
        className="dato"
        error={errores[`${clave}.ultimo_numero`]}
      />
      <p className="col-span-2 text-xs text-muted-foreground">
        {serie.usada ? 'Ya tiene comprobantes: no se puede cambiar.' : serie.serie ? 'Registrada.' : 'Sin registrar todavía.'}
      </p>
    </fieldset>
  )
}

interface Props {
  ambiente: Ambiente
  series: Series
  alGuardar: () => void
}

export function FormularioSeries({ ambiente, series, alGuardar }: Props) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    await guardarSeries(leer(campos, ambiente))
    avisar('exito', 'Series guardadas.')
    alGuardar()
  })

  return (
    <form ref={formulario} onSubmit={(e) => void enviar(e)} noValidate aria-label="Series" className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-2">
        {CASILLEROS.map((casillero) => (
          <Casillero key={casillero.clave} casillero={casillero} serie={series[casillero.clave]} errores={errores} />
        ))}
      </div>
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <Button type="submit" disabled={enviando} className="self-start">
        {enviando ? 'Guardando…' : 'Guardar series'}
      </Button>
    </form>
  )
}
