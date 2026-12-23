import { cantidad } from '@/features/catalogo/formato'
import { type Compra, DOCUMENTOS, type Moneda, type TipoDocumento } from '@/features/compras/facturas/tipos'
import { hoyEnLima } from '@/shared/fecha'
import { Campo, Selector } from '@/shared/ui/campo'

interface Props {
  compra: Compra | undefined
  tipo: TipoDocumento
  setTipo: (tipo: TipoDocumento) => void
  moneda: Moneda
  setMoneda: (moneda: Moneda) => void
  conIgv: boolean
  setConIgv: (conIgv: boolean) => void
  errores: Record<string, string>
}

export function CamposDocumento({ compra, tipo, setTipo, moneda, setMoneda, conIgv, setConIgv, errores }: Props) {
  return (
    <>
      <Selector etiqueta="Tipo de documento" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)} error={errores.tipo_documento}>
        {Object.entries(DOCUMENTOS).map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </Selector>
      <div className="grid grid-cols-[7rem_1fr] gap-3">
        <Campo name="serie" etiqueta="Serie" defaultValue={compra?.serie} maxLength={10} autoComplete="off" className="dato" error={errores.serie} />
        <Campo name="numero" etiqueta="Número" defaultValue={compra?.numero} maxLength={12} inputMode="numeric" autoComplete="off" className="dato" error={errores.numero} />
      </div>
      <Campo name="fecha_emision" etiqueta="Fecha de emisión" type="date" defaultValue={compra?.fecha_emision ?? hoyEnLima()} max={hoyEnLima()} error={errores.fecha_emision} />
      <div className="grid grid-cols-2 gap-3">
        <Selector etiqueta="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)} error={errores.moneda}>
          <option value="PEN">Soles</option>
          <option value="USD">Dólares</option>
        </Selector>
        {moneda === 'USD' && (
          <Campo
            name="tipo_cambio"
            etiqueta="Tipo de cambio"
            defaultValue={compra?.moneda === 'USD' ? cantidad(compra.tipo_cambio) : ''}
            inputMode="decimal"
            autoComplete="off"
            className="dato"
            error={errores.tipo_cambio}
          />
        )}
      </div>
      <Campo
        name="total_documento"
        etiqueta="Total impreso"
        defaultValue={compra?.total}
        inputMode="decimal"
        autoComplete="off"
        className="dato"
        ayuda="Opcional. Si difiere en 0.10 o menos por redondeo, se guarda este."
        error={errores.total_documento}
      />
      {tipo === '01' && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 self-center text-sm text-foreground">
          <input type="checkbox" checked={conIgv} onChange={(e) => setConIgv(e.target.checked)} className="size-4 accent-primary" />
          Los precios ya incluyen IGV
        </label>
      )}
    </>
  )
}
