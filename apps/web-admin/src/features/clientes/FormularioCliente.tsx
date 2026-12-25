import { useState } from 'react'
import { Link } from 'react-router'
import { type Cliente, type DatosCliente, documentoDe, DOCUMENTOS, type TipoDocumento } from '@/features/clientes/tipos'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Campo, Selector } from '@/shared/ui/campo'
import { useEnvio } from '@/shared/useEnvio'

export function leerCliente(formulario: HTMLFormElement): DatosCliente {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()

  return {
    tipo_documento: texto('tipo_documento') as TipoDocumento,
    numero_documento: texto('numero_documento'),
    nombre: texto('nombre'),
    direccion: texto('direccion') || null,
  }
}

interface Campos {
  cliente: Cliente | undefined
  errores: Record<string, string>
  /** Para una factura solo sirve el RUC. */
  soloRuc?: boolean
}

function Documento({ cliente, errores, soloRuc }: Campos) {
  const [tipo, setTipo] = useState<TipoDocumento>(cliente?.tipo_documento ?? (soloRuc ? '6' : '1'))
  const { largo, numerico } = documentoDe(tipo)

  return (
    <>
      <Selector
        etiqueta="Tipo de documento"
        name="tipo_documento"
        value={tipo}
        onChange={(e) => setTipo(e.target.value as TipoDocumento)}
        error={errores.tipo_documento}
      >
        {DOCUMENTOS.filter((d) => !soloRuc || d.valor === '6').map((d) => (
          <option key={d.valor} value={d.valor}>
            {d.nombre}
          </option>
        ))}
      </Selector>
      <Campo
        etiqueta="Número de documento"
        name="numero_documento"
        defaultValue={cliente?.numero_documento}
        inputMode={numerico ? 'numeric' : 'text'}
        maxLength={largo}
        autoComplete="off"
        autoFocus={!cliente}
        className="dato"
        error={errores.numero_documento}
      />
    </>
  )
}

export function CamposCliente(campos: Campos) {
  const { cliente, errores } = campos

  return (
    <>
      <Documento {...campos} />
      <Campo etiqueta="Nombre o razón social" name="nombre" defaultValue={cliente?.nombre} maxLength={160} autoComplete="off" error={errores.nombre} />
      <Campo etiqueta="Dirección (opcional)" name="direccion" defaultValue={cliente?.direccion ?? ''} maxLength={200} autoComplete="off" error={errores.direccion} />
    </>
  )
}

interface Props {
  cliente: Cliente | undefined
  onGuardar: (datos: DatosCliente) => Promise<void>
}

export function FormularioCliente({ cliente, onGuardar }: Props) {
  const { formulario, enviar, enviando, errores, general } = useEnvio((campos) => onGuardar(leerCliente(campos)))

  return (
    <form
      ref={formulario}
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-labelledby="titulo-cliente"
      className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2"
    >
      <h1 id="titulo-cliente" className="border-b pb-3 text-xl font-semibold tracking-tight text-foreground md:col-span-2">
        {cliente ? 'Editar cliente' : 'Nuevo cliente'}
      </h1>
      <CamposCliente cliente={cliente} errores={errores} />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4 md:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : cliente ? 'Guardar cambios' : 'Registrar cliente'}
        </Button>
        <Link to="/clientes" className={buttonVariants({ variant: 'outline' })}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}
