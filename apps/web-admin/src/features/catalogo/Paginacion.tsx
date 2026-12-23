import { Button } from '@/shared/ui/button'

interface Props {
  total: number
  pagina: number
  por_pagina: number
  irA: (pagina: number) => void
}

export function Paginacion({ total, pagina, por_pagina, irA }: Props) {
  if (total <= por_pagina) return null

  const desde = (pagina - 1) * por_pagina + 1
  const hasta = Math.min(pagina * por_pagina, total)

  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="dato text-muted-foreground">{`${desde}–${hasta} de ${total}`}</p>
      <div className="flex gap-2">
        <Button variant="outline" disabled={pagina <= 1} onClick={() => irA(pagina - 1)}>
          Anterior
        </Button>
        <Button variant="outline" disabled={hasta >= total} onClick={() => irA(pagina + 1)}>
          Siguiente
        </Button>
      </div>
    </nav>
  )
}
