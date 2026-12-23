import { cantidad, sinPrecio } from '@/features/catalogo/formato'
import { type Opciones, type Repuesto, UNIDADES } from '@/features/catalogo/tipos'
import { Campo, CampoTexto, Selector } from '@/shared/ui/campo'

interface Props {
  repuesto: Repuesto | undefined
  opciones: Opciones
  ponePrecio: boolean
  errores: Record<string, string>
}

const precioInicial = (r?: Repuesto) => (r && !sinPrecio(r.precio_venta) ? r.precio_venta : '')

export function CamposRepuesto({ repuesto: r, opciones, ponePrecio, errores }: Props) {
  return (
    <>
      <Campo etiqueta="SKU" name="sku" defaultValue={r?.sku} error={errores.sku} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="dato uppercase" autoFocus={!r} />
      <Campo etiqueta="Nombre" name="nombre" defaultValue={r?.nombre} error={errores.nombre} autoComplete="off" />
      <Campo etiqueta="Marca" name="marca" list="marcas" defaultValue={r?.marca} error={errores.marca} autoComplete="off" />
      <Campo etiqueta="Categoría" name="categoria" list="categorias" defaultValue={r?.categoria ?? ''} error={errores.categoria} autoComplete="off" />
      <Selector etiqueta="Unidad de medida" name="unidad_medida" defaultValue={r?.unidad_medida ?? 'NIU'} error={errores.unidad_medida}>
        {Object.entries(UNIDADES).map(([valor, etiqueta]) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </Selector>
      <Campo etiqueta="Anaquel" name="ubicacion" defaultValue={r?.ubicacion ?? ''} error={errores.ubicacion} autoComplete="off" className="dato" />
      <Campo etiqueta="Stock mínimo" name="stock_minimo" inputMode="decimal" defaultValue={r && cantidad(r.stock_minimo)} error={errores.stock_minimo} autoComplete="off" className="dato" />
      <Campo etiqueta="Precio de venta (S/)" name="precio_venta" inputMode="decimal" defaultValue={precioInicial(r)} error={errores.precio_venta} disabled={!ponePrecio} ayuda={ponePrecio ? 'Vacío: queda sin precio.' : 'Solo el administrador lo pone o cambia.'} autoComplete="off" className="dato" />
      <div className="md:col-span-2">
        <CampoTexto etiqueta="Descripción" name="descripcion" defaultValue={r?.descripcion ?? ''} error={errores.descripcion} />
      </div>
      {(['marcas', 'categorias'] as const).map((lista) => (
        <datalist key={lista} id={lista}>
          {opciones[lista].map((nombre) => (
            <option key={nombre} value={nombre} />
          ))}
        </datalist>
      ))}
    </>
  )
}
