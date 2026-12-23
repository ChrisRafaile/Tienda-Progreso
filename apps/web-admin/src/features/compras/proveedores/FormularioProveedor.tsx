import { Link } from 'react-router'
import { cambios, leerProveedor } from '@/features/compras/proveedores/datos'
import type { DatosProveedor, Proveedor } from '@/features/compras/tipos'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvio } from '@/shared/useEnvio'

interface Props {
  proveedor: Proveedor | undefined
  onGuardar: (datos: Partial<DatosProveedor>) => Promise<void>
}

type PropsCampos = { proveedor: Proveedor | undefined; errores: Record<string, string> }

function Campos({ proveedor: p, errores }: PropsCampos) {
  const comun = (nombre: keyof Proveedor) => ({
    name: nombre,
    defaultValue: String(p?.[nombre] ?? ''),
    error: errores[nombre],
    autoComplete: 'off',
  })

  return (
    <>
      <Campo {...comun('ruc')} etiqueta="RUC" inputMode="numeric" maxLength={11} autoFocus={!p} className="dato" />
      <Campo {...comun('razon_social')} etiqueta="Razón social" maxLength={160} />
      <Campo {...comun('nombre_comercial')} etiqueta="Nombre comercial" maxLength={120} />
      <Campo {...comun('direccion')} etiqueta="Dirección" maxLength={200} />
      <Campo {...comun('contacto')} etiqueta="Persona de contacto" maxLength={100} />
      <Campo {...comun('telefono')} etiqueta="Teléfono" type="tel" maxLength={30} />
      <Campo {...comun('correo')} etiqueta="Correo" type="email" maxLength={120} />
      <div className="grid grid-cols-2 gap-4">
        <Campo {...comun('dias_credito')} etiqueta="Días de crédito" inputMode="numeric" maxLength={3} />
        <Campo {...comun('dias_entrega')} etiqueta="Días de entrega" inputMode="numeric" maxLength={3} />
      </div>
    </>
  )
}

export function FormularioProveedor({ proveedor, onGuardar }: Props) {
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    const datos = leerProveedor(campos, proveedor !== undefined)
    await onGuardar(proveedor ? cambios(datos, proveedor) : datos)
  })

  return (
    <form
      ref={formulario}
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-labelledby="titulo-proveedor"
      className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2"
    >
      <h1 id="titulo-proveedor" className="border-b pb-3 text-xl font-semibold tracking-tight text-foreground md:col-span-2">
        {proveedor ? 'Editar proveedor' : 'Nuevo proveedor'}
      </h1>
      <Campos proveedor={proveedor} errores={errores} />
      {proveedor && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground md:col-span-2">
          <input type="checkbox" name="activo" defaultChecked={proveedor.activo} className="size-4 accent-primary" />
          Activo como proveedor
        </label>
      )}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4 md:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : proveedor ? 'Guardar cambios' : 'Crear proveedor'}
        </Button>
        <Link to="/proveedores" className={buttonVariants({ variant: 'outline' })}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}
