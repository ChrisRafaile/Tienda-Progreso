import { Download } from 'lucide-react'
import { pedirCsv } from '@/features/reportes/api'
import type { Rango } from '@/features/reportes/tipos'
import { guardarArchivo } from '@/shared/guardarArchivo'
import { Button } from '@/shared/ui/button'
import { useAccion } from '@/shared/useAccion'

/** El periodo que se está viendo, para abrirlo en Excel. `cargando`: las fechas en pantalla aún no son las pedidas. */
export function DescargarCsv({ rango, cargando }: { rango: Rango; cargando: boolean }) {
  const { hacer, error, ocupado } = useAccion()
  const descargar = () => void hacer(async () => guardarArchivo(await pedirCsv(rango), `ventas-${rango.desde}-a-${rango.hasta}.csv`))

  return (
    <div className="border-t px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
          CSV de apoyo para Excel: no reemplaza el registro de ventas oficial de SUNAT.
        </p>
        <Button variant="outline" disabled={ocupado || cargando} onClick={descargar}>
          <Download aria-hidden />
          {ocupado ? 'Preparando…' : 'Descargar CSV'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
