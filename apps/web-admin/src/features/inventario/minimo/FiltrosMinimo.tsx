import { useCallback } from 'react'
import { listarOpciones } from '@/features/catalogo/api'
import type { useFiltrosMinimo } from '@/features/inventario/minimo/useFiltrosMinimo'
import { Buscador } from '@/shared/ui/buscador'
import { Campo, Selector } from '@/shared/ui/campo'
import { useConsulta } from '@/shared/useConsulta'
import { useTextoDiferido } from '@/shared/useTextoDiferido'

export function FiltrosMinimo({ q, categoria, anaquel, filtrar }: ReturnType<typeof useFiltrosMinimo>) {
  const consultar = useCallback(() => listarOpciones(), [])
  const categorias = useConsulta(consultar).datos?.categorias ?? []
  const estante = useTextoDiferido(anaquel, (valor) => filtrar({ anaquel: valor }))

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <Buscador
        etiqueta="Buscar repuesto"
        pista="Nombre, SKU o código"
        inicial={q}
        onCambio={(texto) => filtrar({ q: texto })}
        onEnviar={(texto) => filtrar({ q: texto.trim() })}
      />
      <Selector etiqueta="Categoría" value={categoria} onChange={(e) => filtrar({ categoria: e.target.value })}>
        <option value="">Todas</option>
        {categorias.map((nombre) => (
          <option key={nombre} value={nombre}>
            {nombre}
          </option>
        ))}
      </Selector>
      <Campo etiqueta="Anaquel" className="dato md:w-32" autoComplete="off" value={estante.texto} onChange={(e) => estante.escribir(e.target.value)} />
    </div>
  )
}
