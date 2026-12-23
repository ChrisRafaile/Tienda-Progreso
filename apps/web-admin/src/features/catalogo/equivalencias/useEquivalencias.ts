import { useCallback } from 'react'
import { enlazarEquivalente, listarEquivalentes, quitarEquivalente } from '@/features/catalogo/api'
import type { Repuesto } from '@/features/catalogo/tipos'
import { useCambio } from '@/shared/useCambio'
import { useConsulta } from '@/shared/useConsulta'

export function useEquivalencias(id: number) {
  const consultar = useCallback(() => listarEquivalentes(id), [id])
  const consulta = useConsulta(consultar)
  const { ocupado, cambiar } = useCambio(consulta.recargar)

  return {
    ...consulta,
    ocupado,
    enlazar: (otro: Repuesto) => cambiar(() => enlazarEquivalente(id, otro.id), 'Equivalencia añadida.'),
    quitar: (otro: Repuesto) => cambiar(() => quitarEquivalente(id, otro.id), 'Equivalencia quitada.'),
  }
}
