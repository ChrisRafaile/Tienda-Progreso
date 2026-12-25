import { UserPlus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { listarClientes } from '@/features/clientes/api'
import { type Cliente, documentoDe } from '@/features/clientes/tipos'
import { NuevoCliente } from '@/features/venta/NuevoCliente'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

interface Eleccion {
  soloRuc: boolean
  onElegir: (cliente: Cliente | undefined) => void
}

const documento = (c: Cliente) => `${documentoDe(c.tipo_documento).nombre} ${c.numero_documento}`

function Resultados({ q, soloRuc, onElegir }: Eleccion & { q: string }) {
  const consultar = useCallback(async () => (q ? listarClientes({ q, pagina: 1, inactivos: false }) : undefined), [q])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  if (!q) return null
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Skeleton aria-label="Buscando cliente" className="h-11" />
  if (datos.clientes.length === 0) return <p className="text-sm text-muted-foreground">{`Nadie coincide con «${q}».`}</p>

  return (
    <>
      <ul className="divide-y rounded-md border text-sm">
        {datos.clientes.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-1.5">
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{c.nombre}</span>
              <span className="dato text-xs text-muted-foreground">{documento(c)}</span>
            </span>
            <Button
              variant="outline"
              data-parada
              aria-label={`Elegir ${c.nombre}`}
              disabled={soloRuc && c.tipo_documento !== '6'}
              onClick={() => onElegir(c)}
            >
              Elegir
            </Button>
          </li>
        ))}
      </ul>
      {datos.total > datos.por_pagina && <p className="text-sm text-muted-foreground">Hay más resultados: afina la búsqueda.</p>}
    </>
  )
}

/** Buscar o crear sin salir de la venta. El Enter solo busca. */
function Busqueda({ soloRuc, onElegir, cerrar }: Eleccion & { cerrar: () => void }) {
  const [q, setQ] = useState('')
  const [creando, setCreando] = useState(false)

  if (creando) return <NuevoCliente soloRuc={soloRuc} onCreado={onElegir} onCancelar={() => setCreando(false)} />

  return (
    <div onKeyDown={moverEntreResultados} className="flex flex-col gap-2">
      <Buscador
        inicial={q}
        etiqueta="Buscar cliente"
        pista={soloRuc ? 'RUC o razón social' : 'DNI, RUC o nombre'}
        region="Elegir cliente"
        autoFocus
        onCambio={setQ}
        onEnviar={(texto) => setQ(texto.trim())}
      />
      <Resultados q={q} soloRuc={soloRuc} onElegir={onElegir} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setCreando(true)}>
          <UserPlus aria-hidden />
          Nuevo cliente
        </Button>
        <Button variant="ghost" onClick={cerrar}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

export function ElegirCliente({ cliente, soloRuc, onElegir }: Eleccion & { cliente: Cliente | undefined }) {
  const [abierto, setAbierto] = useState(false)
  // Al volver de elegir, el foco queda aquí; al aparecer la sección no se le quita al buscador.
  const [usado, setUsado] = useState(false)

  function cerrar() {
    setAbierto(false)
    setUsado(true)
  }

  function elegir(elegido: Cliente | undefined) {
    cerrar()
    onElegir(elegido)
  }

  if (abierto) return <Busqueda soloRuc={soloRuc} onElegir={elegir} cerrar={cerrar} />
  if (!cliente) {
    return (
      <Button variant="outline" autoFocus={usado} onClick={() => setAbierto(true)}>
        Elegir cliente
      </Button>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="text-sm">
        <p className="font-semibold text-foreground">{cliente.nombre}</p>
        <p className="dato text-muted-foreground">{documento(cliente)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" autoFocus={usado} onClick={() => setAbierto(true)}>
          Cambiar cliente
        </Button>
        <Button variant="ghost" onClick={() => elegir(undefined)}>
          Quitar
        </Button>
      </div>
    </div>
  )
}
