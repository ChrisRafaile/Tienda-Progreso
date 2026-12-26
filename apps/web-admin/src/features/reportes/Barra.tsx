/** Un monto frente al mayor de su grupo. El número va escrito al lado: la barra solo compara. */
export function Barra({ monto, mayor }: { monto: string; mayor: number }) {
  const ancho = mayor > 0 ? (Math.max(0, Number(monto)) / mayor) * 100 : 0

  return (
    <span aria-hidden className="block h-2 overflow-hidden rounded-r bg-elevated">
      <span data-barra className="block h-full rounded-r bg-primary" style={{ width: `${ancho}%` }} />
    </span>
  )
}

export const mayorDe = (filas: { neto: string }[]) => Math.max(0, ...filas.map((f) => Number(f.neto)))
