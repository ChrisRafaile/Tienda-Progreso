import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { CamposDocumento } from '@/features/compras/facturas/editor/CamposDocumento'
import { leerCompra, lineasDe, notaIgv } from '@/features/compras/facturas/editor/datos'
import { Lineas } from '@/features/compras/facturas/editor/Lineas'
import { type Elegido, SelectorProveedor } from '@/features/compras/facturas/editor/SelectorProveedor'
import type { Compra, DatosCompra, Moneda, TipoDocumento } from '@/features/compras/facturas/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Seccion } from '@/shared/ui/seccion'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  compra: Compra | undefined
  onGuardar: (datos: DatosCompra, clave: string) => Promise<void>
}

/** Lo que se elige fuera de los campos de texto. */
function useElegido(compra: Compra | undefined) {
  const [proveedor, setProveedor] = useState<Elegido | undefined>(compra?.proveedor)
  const [tipo, setTipo] = useState<TipoDocumento>(compra?.tipo_documento ?? '01')
  const [moneda, setMoneda] = useState<Moneda>(compra?.moneda ?? 'PEN')
  const [conIgv, setConIgv] = useState(compra?.tipo_documento === '01' ? compra.precios_con_igv : false)
  const [lineas, setLineas] = useState(() => lineasDe(compra))

  return { proveedor, setProveedor, tipo, setTipo, moneda, setMoneda, conIgv, setConIgv, lineas, setLineas }
}

export function FormularioCompra({ compra, onGuardar }: Props) {
  const id = useId()
  const elegido = useElegido(compra)
  const { proveedor, tipo, moneda, conIgv, lineas } = elegido
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico<HTMLDivElement>((campos, clave) =>
    onGuardar(leerCompra(campos, { proveedor: proveedor?.id ?? null, tipo, moneda, conIgv, lineas }), clave),
  )
  const rechazado = Object.keys(errores).join()

  // Las líneas quedan fuera del formulario: su primer error también recibe el foco.
  useEffect(() => formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), [rechazado, formulario])

  return (
    <div ref={formulario} className="flex flex-col gap-4">
      <h1 className="border-b pb-3 text-xl font-semibold tracking-tight text-foreground">
        {compra ? 'Corregir compra' : 'Nueva compra'}
      </h1>
      <Seccion titulo="Documento">
        <div className="flex flex-col gap-4 p-4">
          <SelectorProveedor elegido={proveedor} elegir={elegido.setProveedor} error={errores.proveedor_id} />
          <form id={id} aria-label="Datos del documento" onSubmit={(e) => void enviar(e)} onKeyDown={enterAlSiguiente} noValidate className="grid gap-4 md:grid-cols-2">
            <CamposDocumento compra={compra} {...elegido} errores={errores} />
          </form>
        </div>
      </Seccion>
      <Seccion titulo="Repuestos">
        <Lineas lineas={lineas} cambiar={elegido.setLineas} moneda={moneda} igv={notaIgv(tipo, conIgv)} errores={errores} />
      </Seccion>
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {/* Fuera del formulario: ningún Enter llega a este botón. */}
        <Button type="submit" form={id} disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar borrador'}
        </Button>
        <Link to={compra ? `/compras/${compra.id}` : '/compras'} className={buttonVariants({ variant: 'outline' })}>
          Cancelar
        </Link>
        <p className="text-sm text-muted-foreground">Guardar no mueve stock: se revisa y después se registra.</p>
      </div>
    </div>
  )
}
