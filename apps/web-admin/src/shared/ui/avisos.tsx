import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { cn } from '@/shared/cn'

const TIPOS = {
  exito: { Icono: CircleCheck, clase: 'border-success/35 bg-success-soft text-success', ms: 5000 },
  advertencia: { Icono: TriangleAlert, clase: 'border-warning/35 bg-warning-soft text-warning', ms: 8000 },
  error: { Icono: TriangleAlert, clase: 'border-destructive/35 bg-danger-soft text-destructive', ms: 10000 },
}

interface DatosAviso {
  id: number
  tipo: keyof typeof TIPOS
  mensaje: string
}

type Avisar = (tipo: DatosAviso['tipo'], mensaje: string) => void

const Contexto = createContext<Avisar>(() => {})

export const useAvisar = () => useContext(Contexto)

export function Avisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<DatosAviso[]>([])
  const avisar = useCallback<Avisar>((tipo, mensaje) => {
    setAvisos((previos) => [...previos, { id: Date.now() + Math.random(), tipo, mensaje }])
  }, [])
  const cerrar = useCallback((id: number) => setAvisos((previos) => previos.filter((a) => a.id !== id)), [])

  return (
    <Contexto value={avisar}>
      {children}
      <div aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2">
        {avisos.map((aviso) => (
          <Aviso key={aviso.id} {...aviso} cerrar={cerrar} />
        ))}
      </div>
    </Contexto>
  )
}

function Aviso({ id, tipo, mensaje, cerrar }: DatosAviso & { cerrar: (id: number) => void }) {
  const { Icono, clase, ms } = TIPOS[tipo]

  useEffect(() => {
    const reloj = setTimeout(() => cerrar(id), ms)
    return () => clearTimeout(reloj)
  }, [id, ms, cerrar])

  return (
    <div
      className={cn(
        'flex max-w-sm items-center gap-2.5 rounded-lg border py-1 pr-1 pl-3.5 text-sm font-medium shadow-md',
        clase,
      )}
    >
      <Icono aria-hidden className="size-5 shrink-0" />
      <p>{mensaje}</p>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => cerrar(id)}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md transition-colors duration-150 hover:bg-elevated/60 motion-reduce:transition-none"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  )
}
